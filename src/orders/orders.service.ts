import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';

import { Address } from '../users/entities/address.entity';
import { User } from '../users/entities/user.entity';
import { Cart } from '../cart/entities/cart.entity';
import { CartItem } from '../cart/entities/cart-item.entity';
import { ProductStatus } from '../products/enums/product-status.enum';
import { InventoryMovement } from '../inventory/entities/inventory-movement.entity';
import { InventoryStock } from '../inventory/entities/inventory-stock.entity';
import { InventoryMovementType } from '../inventory/enums/inventory-movement-type.enum';
import { Order } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { OrderShippingAddress } from './entities/order-shipping-address.entity';
import { OrderStatus } from './enums/order-status.enum';
import { CreateOrderDto } from './dto/create-order.dto';
import { GetOrdersQueryDto } from './dto/get-orders-query.dto';
import { ShippingMethod } from '../shipping/entities/shipping-method.entity';
import { ShipmentStatus } from '../shipping/enums/shipment-status.enum';
import { OrderShipment } from '../shipping/entities/order-shipment.entity';
import { CheckoutPurchaseMode } from '../common/enums/checkout-purchase-mode.enum';
import { DiscountsService } from '../discounts/discounts.service';

/**
 * Customer-facing order item snapshot.
 */
interface CustomerOrderItemResponse {
  id: number;
  productId: number | null;
  variantId: number | null;
  productName: string;
  sku: string;
  variantTitle: string | null;
  quantity: number;
  unitPrice: string;
  totalPrice: string;
}

/**
 * Customer-facing immutable shipping address snapshot.
 */
interface CustomerOrderShippingAddressResponse {
  id: number;
  receiverName: string;
  mobile: string;
  province: string;
  city: string;
  postalCode: string;
  address: string;
}

/**
 * Explicit allowlist of fields exposed through customer order endpoints.
 */
interface CustomerOrderResponse {
  id: number;
  orderNumber: string;
  status: OrderStatus;
  subtotal: string;
  shippingAmount: string;
  discountAmount: string;
  totalAmount: string;
  note: string | null;
  confirmedAt: Date | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  canceledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  items: CustomerOrderItemResponse[];
  shippingAddress: CustomerOrderShippingAddressResponse | null;
}

/**
 * Handles customer order creation and inventory reservation.
 *
 * Orders are created exclusively from eligible cart items. Items whose
 * quantities exceed their variant's online purchase limit remain in the
 * cart for the separate bulk order request workflow.
 *
 * Inventory reservations, order creation, shipping address snapshots,
 * and cart updates are committed as one database transaction.
 */
@Injectable()
export class OrdersService {
  constructor(
    /**
     * Provides transactional access to order, cart, address,
     * and inventory repositories.
     */
    private readonly dataSource: DataSource,

    /**
     * Provides transactional coupon reservation and lifecycle operations.
     */
    private readonly discountsService: DiscountsService,
  ) {}

  /**
   * Confirms an order after a successful payment.
   *
   * This method must be called with the EntityManager of the active
   * payment transaction. The order and coupon usage are therefore
   * updated atomically.
   *
   * @param manager - Active transaction entity manager.
   * @param orderId - Order identifier.
   * @returns The confirmed order.
   * @throws NotFoundException If the order does not exist.
   * @throws ConflictException If the order is not pending.
   */
  async confirmOrderAfterPayment(
    manager: EntityManager,
    orderId: number,
  ): Promise<Order> {
    const orderRepository = manager.getRepository(Order);

    const order = await orderRepository
      .createQueryBuilder('order')
      .where('order.id = :orderId', { orderId })
      .setLock('pessimistic_write')
      .getOne();

    if (!order) {
      throw new NotFoundException('Order was not found.');
    }

    if (order.status !== OrderStatus.PENDING) {
      throw new ConflictException(
        'Only pending orders can be confirmed after payment.',
      );
    }

    order.status = OrderStatus.CONFIRMED;
    order.confirmedAt = new Date();

    const savedOrder = await orderRepository.save(order);

    await this.discountsService.consumeReservation(manager, order.id);

    return savedOrder;
  }

  /**
   * Creates an online order from eligible items in the customer's cart.
   *
   * @param userId - Authenticated customer's identifier.
   * @param dto - Checkout address, shipping method, coupon, and idempotency data.
   * @returns Created order with customer-visible fields only.
   * @throws NotFoundException If the customer or delivery address is unavailable.
   * @throws BadRequestException If the cart, shipping method, coupon, or order is invalid.
   * @throws ConflictException If the idempotency payload or cart has changed.
   *
   * @remarks
   * Order creation, coupon reservation, shipment creation, inventory
   * reservation, and cart updates are committed as one transaction.
   */
  async createOrder(
    userId: number,
    dto: CreateOrderDto,
  ): Promise<CustomerOrderResponse> {
    const purchaseMode = dto.purchaseMode ?? CheckoutPurchaseMode.SPLIT;

    if (purchaseMode === CheckoutPurchaseMode.ALL_BULK) {
      throw new BadRequestException(
        'Online order creation is not available in all-bulk checkout mode. Please submit a bulk order request instead.',
      );
    }

    const couponCode = dto.couponCode?.trim().toUpperCase() || null;

    const payloadHash = createHash('sha256')
      .update(
        JSON.stringify({
          purchaseMode,
          addressId: dto.addressId,
          shippingMethodId: dto.shippingMethodId,
          customerNote: dto.customerNote?.trim() || null,
          couponCode,
          checkoutIdempotencyKey: dto.checkoutIdempotencyKey,
          cartFingerprint: dto.cartFingerprint.toLowerCase(),
        }),
      )
      .digest('hex');

    return this.dataSource.transaction(
      async (manager): Promise<CustomerOrderResponse> => {
        const user = await manager
          .getRepository(User)
          .createQueryBuilder('user')
          .where('user.id = :userId', { userId })
          .setLock('pessimistic_write')
          .getOne();

        if (!user) {
          throw new NotFoundException('Customer was not found.');
        }

        /**
         * Return a previous successful checkout before reading the current cart.
         */
        const existingOrder = await manager.getRepository(Order).findOne({
          where: {
            user: { id: userId },
            idempotencyKey: dto.idempotencyKey,
          },
          relations: {
            items: true,
            address: true,
            shippingAddress: true,
            shipments: {
              shippingMethod: true,
            },
          },
        });

        if (existingOrder) {
          if (existingOrder.idempotencyPayloadHash !== payloadHash) {
            throw new ConflictException(
              'This idempotency key has already been used with a different order payload.',
            );
          }

          return this.toCustomerOrderResponse(existingOrder);
        }

        const shippingMethod = await manager
          .getRepository(ShippingMethod)
          .createQueryBuilder('shippingMethod')
          .where('shippingMethod.id = :shippingMethodId', {
            shippingMethodId: dto.shippingMethodId,
          })
          .andWhere('shippingMethod.active = :active', {
            active: true,
          })
          .setLock('pessimistic_write')
          .getOne();

        if (!shippingMethod) {
          throw new BadRequestException(
            'The selected shipping method is unavailable. Please select another method.',
          );
        }

        const shippingAmount = BigInt(shippingMethod.price);

        if (shippingAmount < 0n) {
          throw new BadRequestException(
            'The selected shipping method has an invalid price.',
          );
        }

        const cart = await this.lockCustomerCart(manager, userId);
        const cartItems = await this.lockCartItems(manager, cart.id);

        if (cartItems.length === 0) {
          throw new BadRequestException('Your cart is empty.');
        }

        const onlineItems = cartItems.filter(
          (item) => item.quantity <= item.variant.maxOnlineOrderQuantity,
        );

        if (onlineItems.length === 0) {
          throw new BadRequestException(
            'Your cart does not contain any items eligible for online ordering. Please use the bulk order request process.',
          );
        }

        const actualCartFingerprint = this.createCartFingerprint(onlineItems);

        if (actualCartFingerprint !== dto.cartFingerprint.toLowerCase()) {
          throw new ConflictException(
            'Your cart has changed since checkout started. Please refresh your cart and try again.',
          );
        }

        const address = await this.findCustomerAddress(
          manager,
          userId,
          dto.addressId,
        );

        this.validateOnlineItems(onlineItems);

        const allocations = await this.prepareInventoryAllocations(
          manager,
          onlineItems,
        );

        const subtotal = this.calculateSubtotal(onlineItems);
        const subtotalAmount = BigInt(subtotal);
        const totalBeforeDiscount = subtotalAmount + shippingAmount;

        const orderRepository = manager.getRepository(Order);

        const order = orderRepository.create({
          orderNumber: this.generateOrderNumber(),
          idempotencyKey: dto.idempotencyKey,
          idempotencyPayloadHash: payloadHash,
          user: { id: userId },
          addressId: address.id,
          address,
          status: OrderStatus.PENDING,
          subtotal,
          shippingAmount: shippingAmount.toString(),
          discountAmount: '0',
          totalAmount: totalBeforeDiscount.toString(),
          couponId: null,
          couponCode: null,
          note: dto.customerNote?.trim() || null,
        });

        const savedOrder = await orderRepository.save(order);

        /**
         * Split the complete cart into retail and bulk portions.
         *
         * The shared coupon reservation must evaluate the combined checkout
         * subtotal, even though this operation creates only the online order.
         */
        const bulkItems = cartItems.filter(
          (item) => item.quantity > item.variant.maxOnlineOrderQuantity,
        );

        /**
         * Reserve or attach the coupon usage for the complete checkout.
         *
         * The same checkout key is used by the bulk request operation.
         * Only the retail discount is deducted from this online order.
         */
        const couponResult = await this.discountsService.reserveForCheckout(
          manager,
          userId,
          dto.checkoutIdempotencyKey,
          couponCode ?? undefined,
          onlineItems,
          bulkItems,
          savedOrder.id,
        );

        const discountAmount = BigInt(couponResult.retailDiscountAmount);
        const finalTotal = totalBeforeDiscount - discountAmount;

        if (finalTotal < 0n) {
          throw new BadRequestException(
            'The calculated discount cannot exceed the order total.',
          );
        }

        savedOrder.couponId = couponResult.couponId;
        savedOrder.couponCode = couponResult.couponCode;
        savedOrder.discountAmount = couponResult.retailDiscountAmount;
        savedOrder.totalAmount = finalTotal.toString();

        /**
         * Zero-total orders do not require a payment attempt.
         * They are confirmed directly and their shared coupon usage is consumed.
         */
        const isFreeOrder = finalTotal === 0n;

        if (isFreeOrder) {
          savedOrder.status = OrderStatus.CONFIRMED;
          savedOrder.confirmedAt = new Date();
        }

        await orderRepository.save(savedOrder);

        if (isFreeOrder) {
          await this.discountsService.consumeReservation(
            manager,
            savedOrder.id,
          );
        }

        const orderItemRepository = manager.getRepository(OrderItem);

        const orderItems: OrderItem[] = onlineItems.map((cartItem) => {
          const unitPrice = cartItem.variant.price;
          const totalPrice = (
            BigInt(unitPrice) * BigInt(cartItem.quantity)
          ).toString();

          return orderItemRepository.create({
            order: savedOrder,
            productId: cartItem.variant.productId,
            variantId: cartItem.variant.id,
            variant: cartItem.variant,
            productName: cartItem.variant.product.name,
            sku: cartItem.variant.sku,
            variantTitle: null,
            quantity: cartItem.quantity,
            unitPrice,
            totalPrice,
          });
        });

        const savedItems = await orderItemRepository.save(orderItems);

        const shippingAddressRepository =
          manager.getRepository(OrderShippingAddress);

        const shippingAddress = shippingAddressRepository.create({
          order: savedOrder,
          receiverName: address.receiverName,
          mobile: address.mobile,
          province: address.province,
          city: address.city,
          postalCode: address.postalCode,
          address: address.address,
        });

        const savedShippingAddress =
          await shippingAddressRepository.save(shippingAddress);

        const shipmentRepository = manager.getRepository(OrderShipment);

        const shipment = shipmentRepository.create({
          order: savedOrder,
          shippingMethod,
          status: ShipmentStatus.PENDING,
          trackingNumber: null,
          shippedAt: null,
          deliveredAt: null,
        });

        const savedShipment = await shipmentRepository.save(shipment);

        await this.reserveInventory(manager, savedOrder.id, allocations);

        /**
         * Only online-eligible items are removed.
         * Above-limit cart items remain available for bulk ordering.
         */
        await manager
          .getRepository(CartItem)
          .delete(onlineItems.map((item) => item.id));

        savedOrder.items = savedItems;
        savedOrder.address = address;
        savedOrder.shippingAddress = savedShippingAddress;
        savedOrder.shipments = [savedShipment];

        return this.toCustomerOrderResponse(savedOrder);
      },
    );
  }

  /**
   * Creates a stable SHA-256 fingerprint for the online-eligible cart lines.
   *
   * @param items - Locked online-eligible cart items.
   * @returns Lowercase hexadecimal SHA-256 fingerprint.
   *
   * @remarks
   * Cart lines are sorted by variant identifier so the fingerprint does not
   * depend on the order in which the database returns them.
   */
  private createCartFingerprint(items: CartItem[]): string {
    const normalizedItems = items
      .map((item) => ({
        variantId: item.variant.id,
        quantity: item.quantity,
      }))
      .sort((first, second) => first.variantId - second.variantId);

    return createHash('sha256')
      .update(JSON.stringify(normalizedItems))
      .digest('hex');
  }

  /**
   * Locks the authenticated customer's cart before processing checkout.
   *
   * The lock coordinates order creation with cart operations that also
   * acquire a write lock on the cart record.
   *
   * @param manager - Active transaction entity manager.
   * @param userId - Authenticated customer's identifier.
   * @returns Locked customer cart.
   * @throws NotFoundException If the customer has no cart.
   */
  private async lockCustomerCart(
    manager: EntityManager,
    userId: number,
  ): Promise<Cart> {
    const cart = await manager
      .getRepository(Cart)
      .createQueryBuilder('cart')
      .innerJoin('cart.user', 'user')
      .where('user.id = :userId', { userId })
      .setLock('pessimistic_write')
      .getOne();

    if (!cart) {
      throw new NotFoundException('Cart not found.');
    }

    return cart;
  }

  /**
   * Loads and locks cart items together with their product variants,
   * products, and product categories.
   *
   * @param manager - Active transaction entity manager.
   * @param cartId - Customer cart identifier.
   * @returns Locked cart items with all relations required by checkout.
   */
  private async lockCartItems(
    manager: EntityManager,
    cartId: number,
  ): Promise<CartItem[]> {
    return manager
      .getRepository(CartItem)
      .createQueryBuilder('cartItem')
      .innerJoin('cartItem.cart', 'cart')
      .innerJoinAndSelect('cartItem.variant', 'variant')
      .innerJoinAndSelect('variant.product', 'product')
      .leftJoinAndSelect('product.categories', 'category')
      .where('cart.id = :cartId', { cartId })
      .orderBy('cartItem.id', 'ASC')
      .setLock('pessimistic_write')
      .getMany();
  }

  /**
   * Finds a saved address owned by the authenticated customer.
   *
   * The ownership condition prevents customers from using another user's
   * address identifier during checkout.
   *
   * @param manager - Active transaction entity manager.
   * @param userId - Authenticated customer's identifier.
   * @param addressId - Requested saved address identifier.
   * @returns Address used to create the order shipping snapshot.
   * @throws NotFoundException If the address does not belong to the customer.
   */
  private async findCustomerAddress(
    manager: EntityManager,
    userId: number,
    addressId: number,
  ): Promise<Address> {
    const address = await manager.getRepository(Address).findOne({
      where: {
        id: addressId,
        user: { id: userId },
      },
    });

    if (!address) {
      throw new NotFoundException('Delivery address not found.');
    }

    return address;
  }

  /**
   * Validates online-eligible cart items against current product rules.
   *
   * This validation is repeated during checkout because cart contents
   * and product settings may have changed since items were added.
   *
   * @param items - Cart items eligible for online ordering.
   * @throws BadRequestException If a product or variant is unavailable.
   */
  private validateOnlineItems(items: CartItem[]): void {
    for (const item of items) {
      const { variant, quantity } = item;

      if (!variant.active) {
        throw new BadRequestException(`Variant ${variant.sku} is inactive.`);
      }

      if (variant.product.status !== ProductStatus.ACTIVE) {
        throw new BadRequestException(
          `Product ${variant.product.name} is not available for purchase.`,
        );
      }

      if (!Number.isInteger(quantity) || quantity < variant.minOrderQuantity) {
        throw new BadRequestException(
          `Invalid order quantity for variant ${variant.sku}.`,
        );
      }

      if (
        (quantity - variant.minOrderQuantity) % variant.orderQuantityStep !==
        0
      ) {
        throw new BadRequestException(
          `Order quantity for variant ${variant.sku} does not match its required quantity step.`,
        );
      }

      if (quantity > variant.maxOnlineOrderQuantity) {
        throw new BadRequestException(
          `Variant ${variant.sku} exceeds its online order limit.`,
        );
      }

      if (BigInt(variant.price) < 0n) {
        throw new BadRequestException(
          `Invalid price for variant ${variant.sku}.`,
        );
      }
    }
  }

  /**
   * Calculates deterministic stock allocations for all order items.
   *
   * Active warehouses are considered in ascending identifier order.
   * Every relevant stock row is locked before available quantities
   * are calculated, preventing concurrent checkouts from overselling.
   *
   * @param manager - Active transaction entity manager.
   * @param items - Validated online order items.
   * @returns Stock rows and quantities to reserve for each item.
   * @throws ConflictException If any item has insufficient available stock.
   */
  private async prepareInventoryAllocations(
    manager: EntityManager,
    items: CartItem[],
  ): Promise<
    Array<{
      stock: InventoryStock;
      variantId: number;
      quantity: number;
    }>
  > {
    const variantIds = [...new Set(items.map((item) => item.variant.id))].sort(
      (a, b) => a - b,
    );

    const stocks = await manager
      .getRepository(InventoryStock)
      .createQueryBuilder('stock')
      .innerJoinAndSelect('stock.variant', 'variant')
      .innerJoinAndSelect('stock.warehouse', 'warehouse')
      .where('stock.variant_id IN (:...variantIds)', {
        variantIds,
      })
      .andWhere('warehouse.active = :active', {
        active: true,
      })
      .orderBy('stock.variant_id', 'ASC')
      .addOrderBy('warehouse.id', 'ASC')
      .setLock('pessimistic_write')
      .getMany();

    const stocksByVariant = new Map<number, InventoryStock[]>();

    for (const stock of stocks) {
      const variantId = stock.variant.id;
      const variantStocks = stocksByVariant.get(variantId) ?? [];

      variantStocks.push(stock);
      stocksByVariant.set(variantId, variantStocks);
    }

    const allocations: Array<{
      stock: InventoryStock;
      variantId: number;
      quantity: number;
    }> = [];

    for (const item of items) {
      let remainingQuantity = item.quantity;
      const variantStocks = stocksByVariant.get(item.variant.id) ?? [];

      for (const stock of variantStocks) {
        const availableQuantity = stock.quantity - stock.reservedQuantity;

        if (availableQuantity <= 0) {
          continue;
        }

        const allocatedQuantity = Math.min(
          availableQuantity,
          remainingQuantity,
        );

        allocations.push({
          stock,
          variantId: item.variant.id,
          quantity: allocatedQuantity,
        });

        remainingQuantity -= allocatedQuantity;

        if (remainingQuantity === 0) {
          break;
        }
      }

      if (remainingQuantity > 0) {
        throw new ConflictException(
          `Insufficient available inventory for variant ${item.variant.sku}.`,
        );
      }
    }

    return allocations;
  }

  /**
   * Reserves allocated stock and records inventory movement history.
   *
   * Reservation changes only reservedQuantity; physical quantity remains
   * unchanged until the order is completed or otherwise processed.
   *
   * @param manager - Active transaction entity manager.
   * @param orderId - Created order identifier.
   * @param allocations - Prepared stock allocations.
   * @returns Promise resolved after all reservations and movements are saved.
   */
  private async reserveInventory(
    manager: EntityManager,
    orderId: number,
    allocations: Array<{
      stock: InventoryStock;
      variantId: number;
      quantity: number;
    }>,
  ): Promise<void> {
    const stockRepository = manager.getRepository(InventoryStock);
    const movementRepository = manager.getRepository(InventoryMovement);

    const movements: InventoryMovement[] = [];

    for (const allocation of allocations) {
      const { stock, variantId, quantity } = allocation;
      const beforeQuantity = stock.quantity;

      stock.reservedQuantity += quantity;

      movements.push(
        movementRepository.create({
          variantId,
          variant: { id: variantId } as InventoryStock['variant'],
          warehouseId: stock.warehouse.id,
          warehouse: stock.warehouse,
          type: InventoryMovementType.RESERVE,
          quantity,
          beforeQuantity,
          afterQuantity: stock.quantity,
          referenceType: 'ORDER',
          referenceId: orderId,
          reason: 'Inventory reserved for customer order.',
        }),
      );
    }

    await stockRepository.save([
      ...new Set(allocations.map((allocation) => allocation.stock)),
    ]);

    if (movements.length > 0) {
      await movementRepository.save(movements);
    }
  }

  /**
   * Calculates the exact order subtotal using integer arithmetic.
   *
   * BigInt prevents precision loss when handling decimal database prices
   * that may exceed JavaScript's safe integer range.
   *
   * @param items - Online order items.
   * @returns Subtotal represented as a decimal integer string.
   */
  private calculateSubtotal(items: CartItem[]): string {
    const subtotal = items.reduce((total, item) => {
      const lineTotal = BigInt(item.variant.price) * BigInt(item.quantity);

      return total + lineTotal;
    }, 0n);

    return subtotal.toString();
  }

  /**
   * Generates a unique-looking human-readable order number.
   *
   * The database unique constraint remains the final protection against
   * an exceptionally unlikely collision.
   *
   * @returns Generated order number.
   */
  private generateOrderNumber(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = randomBytes(4).toString('hex').toUpperCase();

    return `ORD-${timestamp}-${random}`;
  }

  /**
   * Cancels a pending order owned by the authenticated customer.
   *
   * @param userId - Authenticated customer's identifier.
   * @param orderId - Identifier of the order to cancel.
   * @returns Updated order with customer-visible fields only.
   * @throws NotFoundException If the order does not belong to the customer.
   * @throws ConflictException If the order cannot be canceled.
   *
   * @remarks
   * Inventory reservations, shipments, coupon reservations, and order status
   * are updated within one database transaction.
   */
  async cancelOrder(
    userId: number,
    orderId: number,
  ): Promise<CustomerOrderResponse> {
    return this.dataSource.transaction(
      async (manager): Promise<CustomerOrderResponse> => {
        const order = await manager
          .getRepository(Order)
          .createQueryBuilder('order')
          .innerJoin('order.user', 'user')
          .where('order.id = :orderId', { orderId })
          .andWhere('user.id = :userId', { userId })
          .setLock('pessimistic_write')
          .getOne();

        if (!order) {
          throw new NotFoundException('Order not found.');
        }

        if (order.status !== OrderStatus.PENDING) {
          throw new ConflictException(
            'Only pending orders can be canceled through this operation.',
          );
        }

        await this.releaseReservedInventory(manager, order.id);
        await this.cancelOrderShipments(manager, order.id);

        await this.discountsService.releaseReservation(manager, order.id);

        order.status = OrderStatus.CANCELED;
        order.canceledAt = new Date();

        const savedOrder = await manager.getRepository(Order).save(order);

        return this.toCustomerOrderResponse(savedOrder);
      },
    );
  }

  /**
   * Cancels a pending order through an administrative operation.
   *
   * The order row is locked before checking its status. Reserved inventory,
   * shipment records, and coupon reservations are released inside the same
   * transaction, ensuring that all cancellation operations either succeed
   * or roll back.
   *
   * @param orderId - Order identifier.
   * @returns The canceled order.
   * @throws NotFoundException When the order does not exist.
   * @throws ConflictException When the order is not pending.
   */
  async cancelOrderByAdmin(orderId: number): Promise<Order> {
    return this.dataSource.transaction(async (manager): Promise<Order> => {
      const orderRepository = manager.getRepository(Order);

      const order = await orderRepository
        .createQueryBuilder('order')
        .where('order.id = :orderId', { orderId })
        .setLock('pessimistic_write')
        .getOne();

      if (!order) {
        throw new NotFoundException('Order was not found.');
      }

      if (order.status !== OrderStatus.PENDING) {
        throw new ConflictException('Only pending orders can be canceled.');
      }

      await this.releaseReservedInventory(manager, order.id);
      await this.cancelOrderShipments(manager, order.id);

      await this.discountsService.releaseReservation(manager, order.id);

      order.status = OrderStatus.CANCELED;
      order.canceledAt = new Date();

      return orderRepository.save(order);
    });
  }

  /**
   * Releases all outstanding inventory reservations belonging to an order.
   *
   * @param manager - Active transaction entity manager.
   * @param orderId - Identifier of the order whose reservations are released.
   * @returns Resolves after all stock updates and release movements are saved.
   * @throws ConflictException If recorded reservations exceed reserved stock.
   *
   * @remarks
   * Net reservations are calculated from RESERVE minus RELEASE movements
   * grouped by variant and warehouse. Physical stock quantities remain unchanged.
   * All updates are performed inside the caller's transaction.
   */
  private async releaseReservedInventory(
    manager: EntityManager,
    orderId: number,
  ): Promise<void> {
    const movementRepository = manager.getRepository(InventoryMovement);

    const movements = await movementRepository.find({
      where: {
        referenceType: 'ORDER',
        referenceId: orderId,
        type: In([
          InventoryMovementType.RESERVE,
          InventoryMovementType.RELEASE,
        ]),
      },
      order: {
        id: 'ASC',
      },
    });

    const reservationBalances = new Map<
      string,
      {
        variantId: number;
        warehouseId: number;
        quantity: number;
      }
    >();

    for (const movement of movements) {
      const key = `${movement.variantId}:${movement.warehouseId}`;
      const current = reservationBalances.get(key);

      const quantity =
        movement.type === InventoryMovementType.RESERVE
          ? movement.quantity
          : -movement.quantity;

      if (current) {
        current.quantity += quantity;
      } else {
        reservationBalances.set(key, {
          variantId: movement.variantId,
          warehouseId: movement.warehouseId,
          quantity,
        });
      }
    }

    const outstandingReservations = Array.from(
      reservationBalances.values(),
    ).filter((reservation) => reservation.quantity > 0);

    if (outstandingReservations.length === 0) {
      return;
    }

    const stockRepository = manager.getRepository(InventoryStock);
    const stockQuery = stockRepository
      .createQueryBuilder('stock')
      .innerJoinAndSelect('stock.variant', 'variant')
      .innerJoinAndSelect('stock.warehouse', 'warehouse')
      .setLock('pessimistic_write');

    outstandingReservations.forEach((reservation, index) => {
      const condition = `(variant.id = :variantId${index} AND warehouse.id = :warehouseId${index})`;

      const parameters = {
        [`variantId${index}`]: reservation.variantId,
        [`warehouseId${index}`]: reservation.warehouseId,
      };

      if (index === 0) {
        stockQuery.where(condition, parameters);
      } else {
        stockQuery.orWhere(condition, parameters);
      }
    });

    const stocks = await stockQuery.getMany();

    const stockMap = new Map(
      stocks.map((stock) => [
        `${stock.variant.id}:${stock.warehouse.id}`,
        stock,
      ]),
    );

    const movementsToSave: InventoryMovement[] = [];

    for (const reservation of outstandingReservations) {
      const key = `${reservation.variantId}:${reservation.warehouseId}`;
      const stock = stockMap.get(key);

      if (!stock) {
        throw new ConflictException(
          `Inventory stock not found for variant ${reservation.variantId} and warehouse ${reservation.warehouseId}.`,
        );
      }

      if (stock.reservedQuantity < reservation.quantity) {
        throw new ConflictException(
          `Reserved inventory is insufficient for variant ${reservation.variantId}.`,
        );
      }

      stock.reservedQuantity -= reservation.quantity;

      movementsToSave.push(
        movementRepository.create({
          variantId: reservation.variantId,
          warehouseId: reservation.warehouseId,
          type: InventoryMovementType.RELEASE,
          quantity: reservation.quantity,
          beforeQuantity: stock.quantity,
          afterQuantity: stock.quantity,
          referenceType: 'ORDER',
          referenceId: orderId,
          reason: `Inventory reservation released for order ${orderId}`,
        }),
      );
    }

    await stockRepository.save(stocks);
    await movementRepository.save(movementsToSave);
  }

  /**
   * Retrieves the authenticated customer's order history.
   *
   * @param userId - Authenticated customer's identifier.
   * @param query - Pagination and optional status filters.
   * @returns Paginated customer orders and pagination metadata.
   *
   * @remarks
   * Results are ordered by creation date, newest first.
   * Only orders belonging to the authenticated customer are returned.
   */
  async getCustomerOrders(
    userId: number,
    query: GetOrdersQueryDto,
  ): Promise<{
    data: CustomerOrderResponse[];
    meta: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const queryBuilder = this.dataSource
      .getRepository(Order)
      .createQueryBuilder('order')
      .innerJoin('order.user', 'user')
      .leftJoinAndSelect('order.items', 'item')
      .where('user.id = :userId', { userId })
      .orderBy('order.createdAt', 'DESC')
      .addOrderBy('order.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.status) {
      queryBuilder.andWhere('order.status = :status', {
        status: query.status,
      });
    }

    const [orders, total] = await queryBuilder.getManyAndCount();

    return {
      data: orders.map((order) => this.toCustomerOrderResponse(order)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Retrieves a customer's order with its item and delivery snapshots.
   *
   * @param userId - Authenticated customer's identifier.
   * @param orderId - Identifier of the requested order.
   * @returns Customer-visible order details.
   * @throws NotFoundException If the order does not belong to the customer.
   *
   * @remarks
   * Ownership is checked directly in the database query to prevent
   * customers from accessing other customers' orders.
   */
  async getCustomerOrderById(
    userId: number,
    orderId: number,
  ): Promise<CustomerOrderResponse> {
    const order = await this.dataSource
      .getRepository(Order)
      .createQueryBuilder('order')
      .innerJoin('order.user', 'user')
      .leftJoinAndSelect('order.items', 'item')
      .leftJoinAndSelect('order.shippingAddress', 'shippingAddress')
      .where('order.id = :orderId', { orderId })
      .andWhere('user.id = :userId', { userId })
      .getOne();

    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    return this.toCustomerOrderResponse(order);
  }

  /**
   * Retrieves active shipping methods available for customer checkout.
   *
   * @returns Active shipping methods with their current prices.
   *
   * @remarks
   * TypeORM automatically excludes soft-deleted records because the entity
   * uses DeleteDateColumn. The client receives only the fields required
   * to display and select a shipping method.
   */
  async getActiveShippingMethods(): Promise<
    Array<{
      id: number;
      name: string;
      price: string;
    }>
  > {
    return this.dataSource.getRepository(ShippingMethod).find({
      select: {
        id: true,
        name: true,
        price: true,
      },
      where: {
        active: true,
      },
      order: {
        id: 'ASC',
      },
    });
  }

  /**
   * Marks all shipment records belonging to an order as canceled.
   *
   * @param manager - Active transaction entity manager.
   * @param orderId - Order identifier.
   * @returns Promise resolved after all shipment records are updated.
   */
  private async cancelOrderShipments(
    manager: EntityManager,
    orderId: number,
  ): Promise<void> {
    const shipmentRepository = manager.getRepository(OrderShipment);

    const shipments = await shipmentRepository.find({
      where: {
        order: { id: orderId },
      },
    });

    if (shipments.length === 0) {
      return;
    }

    for (const shipment of shipments) {
      shipment.status = ShipmentStatus.CANCELED;
    }

    await shipmentRepository.save(shipments);
  }

  /**
   * Maps an order entity to the explicitly allowed customer response contract.
   *
   * @param order - Order entity loaded by a customer-facing operation.
   * @returns Order data containing only customer-visible fields.
   */
  private toCustomerOrderResponse(order: Order): CustomerOrderResponse {
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      subtotal: order.subtotal,
      shippingAmount: order.shippingAmount,
      discountAmount: order.discountAmount,
      totalAmount: order.totalAmount,
      note: order.note,
      confirmedAt: order.confirmedAt,
      shippedAt: order.shippedAt,
      deliveredAt: order.deliveredAt,
      canceledAt: order.canceledAt,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      items: (order.items ?? []).map((item) => ({
        id: item.id,
        productId: item.productId,
        variantId: item.variantId,
        productName: item.productName,
        sku: item.sku,
        variantTitle: item.variantTitle,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: item.totalPrice,
      })),
      shippingAddress: order.shippingAddress
        ? {
            id: order.shippingAddress.id,
            receiverName: order.shippingAddress.receiverName,
            mobile: order.shippingAddress.mobile,
            province: order.shippingAddress.province,
            city: order.shippingAddress.city,
            postalCode: order.shippingAddress.postalCode,
            address: order.shippingAddress.address,
          }
        : null,
    };
  }
}
