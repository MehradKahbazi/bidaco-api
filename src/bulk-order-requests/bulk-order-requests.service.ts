import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { DataSource, EntityManager, Repository } from 'typeorm';

import { ProductStatus } from '../products/enums/product-status.enum';
import { User } from '../users/entities/user.entity';
import { ProductVariant } from '../products/entities/product-variant.entity';
import { Cart } from '../cart/entities/cart.entity';
import { CartItem } from '../cart/entities/cart-item.entity';
import { CreateBulkOrderRequestDto } from './dto/create-bulk-order-request.dto';
import { CreatePaymentEvidenceDto } from './dto/create-payment-evidence.dto';
import {
  BulkOrderRequest,
  BulkOrderRequestDeliverySnapshot,
} from './entities/bulk-order-request.entity';
import { BulkOrderRequestItem } from './entities/bulk-order-request-item.entity';
import { BulkOrderRequestPaymentEvidence } from './entities/bulk-order-request-payment-evidence.entity';
import { BulkOrderRequestStatus } from './enums/bulk-order-request-status.enum';
import { PaymentEvidenceSource } from './enums/payment-evidence-source.enum';
import { PaymentEvidenceStatus } from './enums/payment-evidence-status.enum';
import { CheckoutPurchaseMode } from '../common/enums/checkout-purchase-mode.enum';
import { ShippingMethod } from '../shipping/entities/shipping-method.entity';
import { Address } from '../users/entities';
import { Media } from '../media/entities';
import { InventoryStock } from '../inventory/entities/inventory-stock.entity';
import { InventoryMovement } from '../inventory/entities/inventory-movement.entity';
import { InventoryMovementType } from '../inventory/enums/inventory-movement-type.enum';
import { DiscountsService } from '../discounts/discounts.service';

/**
 * Defines the private receipt metadata exposed in customer responses.
 */
type CustomerReceiptMedia = Pick<Media, 'id' | 'mimeType' | 'size'>;

/**
 * Customer-safe representation of a bulk order request.
 *
 * Internal administrator notes and user relations are intentionally omitted.
 * Private receipt storage paths are never exposed to customers.
 */
type CustomerBulkOrderRequest = Omit<
  Pick<
    BulkOrderRequest,
    | 'id'
    | 'requestNumber'
    | 'status'
    | 'subtotal'
    | 'customerNote'
    | 'rejectionReason'
    | 'reviewedAt'
    | 'createdAt'
    | 'updatedAt'
    | 'deletedAt'
    | 'addressId'
    | 'shippingMethodId'
    | 'items'
    | 'paymentEvidences'
    | 'trackingNumber'
    | 'shippedAt'
    | 'deliveredAt'
    | 'couponId'
    | 'couponCode'
    | 'discountAmount'
  >,
  'paymentEvidences'
> & {
  address: BulkOrderRequestDeliverySnapshot['address'] | null;
  shippingMethod: BulkOrderRequestDeliverySnapshot['shippingMethod'] | null;
  paymentEvidences: Array<
    Omit<BulkOrderRequestPaymentEvidence, 'receiptMedia'> & {
      receiptMedia: CustomerReceiptMedia | null;
    }
  >;
};

/**
 * Manages customer bulk order requests and payment evidence submissions.
 *
 * @remarks
 * All database writes are executed inside TypeORM transactions.
 * Customer read operations are always scoped to the authenticated customer.
 */
@Injectable()
export class BulkOrderRequestsService {
  /**
   * Initializes the service dependencies.
   *
   * @param bulkOrderRequestRepository Repository for bulk order requests.
   * @param dataSource TypeORM data source for transactional operations.
   * @param discountsService Coupon reservation and lifecycle operations.
   */
  constructor(
    @InjectRepository(BulkOrderRequest)
    private readonly bulkOrderRequestRepository: Repository<BulkOrderRequest>,
    private readonly dataSource: DataSource,
    private readonly discountsService: DiscountsService,
  ) {}

  /**
   * Returns all bulk order requests belonging to the authenticated customer.
   *
   * @param customerId ID of the authenticated customer.
   * @returns Customer-owned requests ordered from newest to oldest.
   */
  async findMine(customerId: number): Promise<CustomerBulkOrderRequest[]> {
    const requests = await this.bulkOrderRequestRepository.find({
      where: {
        customer: { id: customerId },
      },
      relations: {
        address: true,
        shippingMethod: true,
        items: true,
        paymentEvidences: {
          receiptMedia: true,
        },
      },
      order: {
        id: 'DESC',
      },
    });

    return requests.map((request) => this.toCustomerRequest(request));
  }

  /**
   * Returns one bulk order request belonging to the authenticated customer.
   *
   * @param customerId ID of the authenticated customer.
   * @param requestId ID of the requested bulk order.
   * @returns The request with its items, delivery information, and payment evidence.
   * @throws NotFoundException When the request does not exist or is not owned
   * by the authenticated customer.
   */
  async findMineById(
    customerId: number,
    requestId: number,
  ): Promise<CustomerBulkOrderRequest> {
    const request = await this.bulkOrderRequestRepository.findOne({
      where: {
        id: requestId,
        customer: { id: customerId },
      },
      relations: {
        address: true,
        shippingMethod: true,
        items: true,
        paymentEvidences: {
          receiptMedia: true,
        },
      },
    });

    if (!request) {
      throw new NotFoundException('Bulk order request was not found.');
    }

    return this.toCustomerRequest(request);
  }

  /**
   * Creates a bulk order request from the customer's cart.
   *
   * @remarks
   * The method validates the customer's cart, selected delivery address,
   * shipping method, product variants, and requested quantities.
   *
   * Inventory availability is checked under pessimistic locks before the
   * request is created. All requested quantities must be available; otherwise,
   * the entire operation is rejected.
   *
   * Inventory reservation, request creation, and cart item removal are
   * executed within the same database transaction. Any failure rolls back
   * all changes.
   *
   * Idempotency protection ensures that retrying an identical request
   * returns the previously created request without creating another
   * reservation or consuming cart items again.
   *
   * @param customerId - The ID of the customer creating the request.
   * @param dto - The bulk order request data.
   * @returns The created bulk order request with its delivery and item details.
   * @throws BadRequestException If the cart, requested items, quantities,
   * purchase mode, or selected shipping method is invalid.
   * @throws NotFoundException If the customer, cart, delivery address,
   * or requested resources cannot be found.
   * @throws ConflictException If the idempotency key is reused with a
   * different payload or available inventory is insufficient.
   */
  async create(
    customerId: number,
    dto: CreateBulkOrderRequestDto,
  ): Promise<CustomerBulkOrderRequest> {
    if (!dto.items?.length) {
      throw new BadRequestException(
        'At least one product variant is required.',
      );
    }

    const purchaseMode = dto.purchaseMode ?? CheckoutPurchaseMode.SPLIT;
    const variantIds = dto.items.map((item) => item.variantId);

    if (new Set(variantIds).size !== variantIds.length) {
      throw new BadRequestException(
        'Duplicate product variants are not allowed.',
      );
    }

    const normalizedItems = [...dto.items]
      .map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
      }))
      .sort((first, second) => first.variantId - second.variantId);

    /**
     * Delivery information is part of the idempotency payload.
     * Reusing the same key with another address or shipping method is rejected.
     */
    const payloadHash = createHash('sha256')
      .update(
        JSON.stringify({
          purchaseMode,
          addressId: dto.addressId,
          shippingMethodId: dto.shippingMethodId,
          items: normalizedItems,
          customerNote: dto.customerNote?.trim() || null,
          checkoutIdempotencyKey: dto.checkoutIdempotencyKey,
          couponCode: dto.couponCode?.trim().toUpperCase() || null,
        }),
      )
      .digest('hex');

    const requestId = await this.dataSource.transaction(async (manager) => {
      const user = await manager
        .getRepository(User)
        .createQueryBuilder('user')
        .where('user.id = :customerId', { customerId })
        .setLock('pessimistic_write')
        .getOne();

      if (!user) {
        throw new NotFoundException('Customer was not found.');
      }

      const cartRepository = manager.getRepository(Cart);
      const cartItemRepository = manager.getRepository(CartItem);
      const requestRepository = manager.getRepository(BulkOrderRequest);
      const itemRepository = manager.getRepository(BulkOrderRequestItem);

      /**
       * Return the original request when this is an exact retry.
       *
       * This check must happen before address, shipping method, and cart
       * validation because a successful previous request has already removed
       * its submitted cart items.
       */
      const existingRequest = await requestRepository.findOne({
        where: {
          customer: { id: customerId },
          idempotencyKey: dto.idempotencyKey,
        },
        relations: {
          items: true,
        },
      });

      if (existingRequest) {
        if (existingRequest.idempotencyPayloadHash !== payloadHash) {
          throw new ConflictException(
            'This idempotency key has already been used with a different bulk request payload.',
          );
        }

        return existingRequest.id;
      }

      /**
       * Validate that the selected address belongs to the authenticated user.
       */
      const address = await manager.getRepository(Address).findOne({
        where: {
          id: dto.addressId,
          user: { id: customerId },
        },
      });

      if (!address) {
        throw new NotFoundException('Delivery address not found.');
      }

      /**
       * Lock and validate the selected shipping method.
       */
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

      if (BigInt(shippingMethod.price) < 0n) {
        throw new BadRequestException(
          'The selected shipping method has an invalid price.',
        );
      }

      /**
       * Lock the customer's cart.
       */
      const cart = await cartRepository
        .createQueryBuilder('cart')
        .innerJoin('cart.user', 'user')
        .where('user.id = :customerId', { customerId })
        .setLock('pessimistic_write')
        .getOne();

      if (!cart) {
        throw new NotFoundException('Cart not found.');
      }

      /**
       * Lock cart items and load their product and variant relations.
       */
      const cartItems = await cartItemRepository
        .createQueryBuilder('cartItem')
        .innerJoin('cartItem.cart', 'cart')
        .innerJoinAndSelect('cartItem.variant', 'variant')
        .innerJoinAndSelect('variant.product', 'product')
        .leftJoinAndSelect('product.categories', 'category')
        .where('cart.id = :cartId', { cartId: cart.id })
        .orderBy('cartItem.id', 'ASC')
        .setLock('pessimistic_write')
        .getMany();

      if (cartItems.length === 0) {
        throw new BadRequestException('Your cart is empty.');
      }

      /**
       * Load variant attribute values separately.
       *
       * Keeping these joins outside the locked cart-item query avoids applying
       * pessimistic locks to optional attribute relations.
       */
      const cartVariantIds = cartItems.map((cartItem) => cartItem.variant.id);

      const variantsWithAttributes = await manager
        .getRepository(ProductVariant)
        .createQueryBuilder('variant')
        .leftJoinAndSelect('variant.attributeValues', 'variantAttributeValue')
        .leftJoinAndSelect(
          'variantAttributeValue.attributeValue',
          'attributeValue',
        )
        .leftJoinAndSelect('attributeValue.attribute', 'attribute')
        .where('variant.id IN (:...variantIds)', {
          variantIds: cartVariantIds,
        })
        .getMany();

      const variantsById = new Map(
        variantsWithAttributes.map((variant) => [variant.id, variant]),
      );

      const cartItemsByVariantId = new Map(
        cartItems.map((cartItem) => [cartItem.variant.id, cartItem]),
      );

      /**
       * ALL_BULK is only available when at least one cart line exceeds
       * its configured online purchase limit.
       */
      const hasBulkEligibleItems = cartItems.some(
        (cartItem) =>
          cartItem.quantity > cartItem.variant.maxOnlineOrderQuantity,
      );

      if (
        purchaseMode === CheckoutPurchaseMode.ALL_BULK &&
        !hasBulkEligibleItems
      ) {
        throw new BadRequestException(
          'All-bulk checkout is available only when your cart contains at least one item exceeding its online order limit.',
        );
      }

      /**
       * ALL_BULK must include every cart item.
       */
      if (
        purchaseMode === CheckoutPurchaseMode.ALL_BULK &&
        dto.items.length !== cartItems.length
      ) {
        throw new BadRequestException(
          'All cart items must be included in an all-bulk request.',
        );
      }

      const requestItems: Partial<BulkOrderRequestItem>[] = [];
      const consumedCartItemIds: number[] = [];

      /**
       * Collect inventory requirements for every requested variant.
       * Actual stock validation and locking happen after all cart validations.
       */
      const inventoryRequirements: Array<{
        variantId: number;
        quantity: number;
        sku: string;
      }> = [];

      let subtotal = 0n;

      for (const requestedItem of dto.items) {
        const cartItem = cartItemsByVariantId.get(requestedItem.variantId);

        if (!cartItem) {
          throw new BadRequestException(
            `Product variant ${requestedItem.variantId} is not in your cart.`,
          );
        }

        if (cartItem.quantity !== requestedItem.quantity) {
          throw new BadRequestException(
            `Cart quantity for variant ${requestedItem.variantId} has changed. Please refresh your cart.`,
          );
        }

        const variant = cartItem.variant;
        const product = variant.product;

        if (!variant.active || product.status !== ProductStatus.ACTIVE) {
          throw new BadRequestException(
            `Product variant ${variant.sku} is no longer available.`,
          );
        }

        this.validateQuantity(variant, requestedItem.quantity);

        /**
         * SPLIT mode only accepts quantities exceeding the online limit.
         * ALL_BULK deliberately allows quantities at or below that limit.
         */
        if (
          purchaseMode === CheckoutPurchaseMode.SPLIT &&
          requestedItem.quantity <= variant.maxOnlineOrderQuantity
        ) {
          throw new BadRequestException(
            `Quantity for ${variant.sku} must exceed its online order limit of ${variant.maxOnlineOrderQuantity}.`,
          );
        }

        inventoryRequirements.push({
          variantId: variant.id,
          quantity: requestedItem.quantity,
          sku: variant.sku,
        });

        const unitPrice = BigInt(variant.price);
        const totalPrice = unitPrice * BigInt(requestedItem.quantity);

        subtotal += totalPrice;

        const variantWithAttributes = variantsById.get(variant.id);

        requestItems.push({
          productId: product.id,
          variantId: variant.id,
          variant,
          productName: product.name,
          sku: variant.sku,
          variantTitle: variantWithAttributes
            ? this.getVariantTitle(variantWithAttributes)
            : null,
          quantity: requestedItem.quantity,
          unitPrice: unitPrice.toString(),
          totalPrice: totalPrice.toString(),
        });

        consumedCartItemIds.push(cartItem.id);
      }

      /**
       * Lock and validate all required inventory before creating the request.
       *
       * Every requested variant must have sufficient available stock.
       * If even one variant is unavailable, the transaction is rolled back.
       */
      const inventoryAllocations = await this.prepareBulkInventoryAllocations(
        manager,
        inventoryRequirements,
      );

      /**
       * Preserve delivery information as it existed when the request
       * was submitted. Later address or shipping method edits will not
       * change the historical request details.
       */
      const deliverySnapshot = {
        address: {
          id: address.id,
          title: address.title,
          receiverName: address.receiverName,
          mobile: address.mobile,
          province: address.province,
          city: address.city,
          postalCode: address.postalCode,
          address: address.address,
        },
        shippingMethod: {
          id: shippingMethod.id,
          name: shippingMethod.name,
          price: shippingMethod.price,
        },
      };

      /**
       * Resolve the complete checkout portions before reserving the coupon.
       *
       * In SPLIT mode, quantities within the online limit belong to retail.
       * In ALL_BULK mode, every cart item is treated as a bulk purchase.
       *
       * This also supports either operation being submitted first:
       * an existing usage is reused, otherwise the complete cart is evaluated.
       */
      const checkoutRetailItems =
        purchaseMode === CheckoutPurchaseMode.ALL_BULK
          ? []
          : cartItems.filter(
              (item) => item.quantity <= item.variant.maxOnlineOrderQuantity,
            );

      const checkoutBulkItems: CartItem[] = dto.items.map((requestedItem) => {
        const cartItem = cartItemsByVariantId.get(requestedItem.variantId);

        if (!cartItem) {
          throw new ConflictException(
            `Product variant ${requestedItem.variantId} is no longer available in the cart.`,
          );
        }

        return cartItem;
      });

      const request = requestRepository.create({
        requestNumber: this.generateRequestNumber(),
        idempotencyKey: dto.idempotencyKey,
        idempotencyPayloadHash: payloadHash,
        status: BulkOrderRequestStatus.AWAITING_PAYMENT,
        subtotal: subtotal.toString(),
        couponId: null,
        couponCode: null,
        discountAmount: '0',
        customerNote: dto.customerNote?.trim() || null,
        customer: { id: customerId },
        addressId: address.id,
        address,
        shippingMethodId: shippingMethod.id,
        shippingMethod,
        deliverySnapshot,
        items: requestItems.map((item) => itemRepository.create(item)),
      });

      const savedRequest = await requestRepository.save(request);

      /**
       * Reserve or attach the shared coupon usage for this checkout.
       *
       * The usage is created only once, regardless of which checkout
       * operation is submitted first. The bulk request stores only its
       * allocated share of the total discount.
       */
      const couponResult = await this.discountsService.reserveForCheckout(
        manager,
        customerId,
        dto.checkoutIdempotencyKey,
        dto.couponCode,
        checkoutRetailItems,
        checkoutBulkItems,
        undefined,
        savedRequest.id,
      );

      savedRequest.couponId = couponResult.couponId;
      savedRequest.couponCode = couponResult.couponCode;
      savedRequest.discountAmount = couponResult.bulkDiscountAmount;

      await requestRepository.save(savedRequest);

      /**
       * Reserve all allocated inventory immediately after request creation.
       *
       * Reservation and request creation belong to the same transaction.
       * Any failure rolls back the request, reservation, and inventory movements.
       */
      await this.reserveBulkInventory(
        manager,
        savedRequest.id,
        inventoryAllocations,
      );

      /**
       * In ALL_BULK mode every cart item has been included.
       * In SPLIT mode only submitted bulk items are removed.
       */
      await cartItemRepository.delete(consumedCartItemIds);

      return savedRequest.id;
    });

    /**
     * Reload the saved request with its delivery and item relations.
     */
    const createdRequest = await this.bulkOrderRequestRepository.findOne({
      where: {
        id: requestId,
        customer: { id: customerId },
      },
      relations: {
        address: true,
        shippingMethod: true,
        items: true,
      },
    });

    if (!createdRequest) {
      throw new NotFoundException('Bulk order request was not found.');
    }

    return this.toCustomerRequest(createdRequest);
  }

  /**
   * Calculates deterministic inventory allocations for a bulk order request.
   *
   * Active warehouses are considered in ascending identifier order.
   * Every relevant stock row is locked before available quantities
   * are calculated, preventing concurrent requests from overselling.
   *
   * @param manager - Active transaction entity manager.
   * @param items - Required product variants and quantities.
   * @returns Stock rows and quantities allocated to each request item.
   * @throws ConflictException If any variant has insufficient available stock.
   */
  private async prepareBulkInventoryAllocations(
    manager: EntityManager,
    items: Array<{
      variantId: number;
      quantity: number;
      sku: string;
    }>,
  ): Promise<
    Array<{
      stock: InventoryStock;
      variantId: number;
      quantity: number;
    }>
  > {
    const variantIds = [...new Set(items.map((item) => item.variantId))].sort(
      (first, second) => first - second,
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
      const variantStocks = stocksByVariant.get(item.variantId) ?? [];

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
          variantId: item.variantId,
          quantity: allocatedQuantity,
        });

        remainingQuantity -= allocatedQuantity;

        if (remainingQuantity === 0) {
          break;
        }
      }

      if (remainingQuantity > 0) {
        throw new ConflictException(
          `Insufficient available inventory for variant ${item.sku}.`,
        );
      }
    }

    return allocations;
  }

  /**
   * Reserves allocated inventory and records movement history.
   *
   * Physical stock quantity remains unchanged. Only reservedQuantity
   * is increased, reducing the available inventory for other operations.
   *
   * @param manager - Active transaction entity manager.
   * @param requestId - Created bulk order request identifier.
   * @param allocations - Previously validated inventory allocations.
   * @returns Promise resolved after all reservations and movements are saved.
   */
  private async reserveBulkInventory(
    manager: EntityManager,
    requestId: number,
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

      stock.reservedQuantity += quantity;

      movements.push(
        movementRepository.create({
          variantId,
          variant: { id: variantId } as InventoryStock['variant'],
          warehouseId: stock.warehouse.id,
          warehouse: stock.warehouse,
          type: InventoryMovementType.RESERVE,
          quantity,
          beforeQuantity: stock.quantity,
          afterQuantity: stock.quantity,
          referenceType: 'BULK_ORDER_REQUEST',
          referenceId: requestId,
          reason: 'Inventory reserved for bulk order request.',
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
   * Cancels a customer's bulk order request and releases its reserved inventory.
   *
   * @param customerId - Identifier of the authenticated customer.
   * @param requestId - Identifier of the request to cancel.
   * @returns The updated customer bulk order request.
   * @throws NotFoundException If the request does not belong to the customer.
   * @throws BadRequestException If the request cannot be cancelled in its current status.
   * @throws ConflictException If the inventory reservation cannot be released.
   *
   * @remarks
   * Customers can cancel requests only while they are awaiting payment.
   * Requests under payment review or already confirmed cannot be cancelled
   * through this endpoint.
   *
   * The request status update and inventory release are performed in one
   * transaction to prevent partially completed cancellations.
   */
  async cancel(
    customerId: number,
    requestId: number,
  ): Promise<CustomerBulkOrderRequest> {
    await this.dataSource.transaction(async (manager) => {
      const request = await manager
        .getRepository(BulkOrderRequest)
        .createQueryBuilder('request')
        .innerJoin('request.customer', 'customer')
        .where('request.id = :requestId', { requestId })
        .andWhere('customer.id = :customerId', { customerId })
        .setLock('pessimistic_write')
        .getOne();

      if (!request) {
        throw new NotFoundException('Bulk order request was not found.');
      }

      if (request.status !== BulkOrderRequestStatus.AWAITING_PAYMENT) {
        throw new BadRequestException(
          'Only bulk order requests awaiting payment can be cancelled.',
        );
      }

      await this.releaseBulkRequestInventory(manager, requestId);

      request.status = BulkOrderRequestStatus.CANCELLED;

      await manager.getRepository(BulkOrderRequest).save(request);
      await this.discountsService.releaseReservationByBulkRequest(
        manager,
        requestId,
      );
    });

    return this.findMineById(customerId, requestId);
  }

  /**
   * Releases the outstanding inventory reservations associated with a bulk request.
   *
   * @param manager - Active transaction entity manager.
   * @param requestId - Identifier of the bulk order request.
   * @returns Resolves after stock balances and release movements are saved.
   * @throws ConflictException If reservation history or stock balances are inconsistent.
   *
   * @remarks
   * Outstanding reservations are calculated from RESERVE minus RELEASE movements,
   * grouped by variant and warehouse.
   *
   * Physical stock quantities remain unchanged. Only reserved quantities decrease.
   * All changes participate in the caller's transaction.
   */
  private async releaseBulkRequestInventory(
    manager: EntityManager,
    requestId: number,
  ): Promise<void> {
    const movementRepository = manager.getRepository(InventoryMovement);
    const stockRepository = manager.getRepository(InventoryStock);

    const movements = await movementRepository
      .createQueryBuilder('movement')
      .where('movement.referenceType = :referenceType', {
        referenceType: 'BULK_ORDER_REQUEST',
      })
      .andWhere('movement.referenceId = :requestId', { requestId })
      .andWhere('movement.type IN (:...types)', {
        types: [InventoryMovementType.RESERVE, InventoryMovementType.RELEASE],
      })
      .orderBy('movement.id', 'ASC')
      .getMany();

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

    if (
      Array.from(reservationBalances.values()).some(
        (reservation) => reservation.quantity < 0,
      )
    ) {
      throw new ConflictException(
        'Bulk request inventory reservation history is inconsistent.',
      );
    }

    if (outstandingReservations.length === 0) {
      return;
    }

    /**
     * Lock the exact stock records in deterministic order.
     */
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

    const stocksByLocation = new Map(
      stocks.map((stock) => [
        `${stock.variant.id}:${stock.warehouse.id}`,
        stock,
      ]),
    );

    const releaseMovements: InventoryMovement[] = [];

    for (const reservation of outstandingReservations) {
      const key = `${reservation.variantId}:${reservation.warehouseId}`;
      const stock = stocksByLocation.get(key);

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

      releaseMovements.push(
        movementRepository.create({
          variantId: reservation.variantId,
          warehouseId: reservation.warehouseId,
          type: InventoryMovementType.RELEASE,
          quantity: reservation.quantity,
          beforeQuantity: stock.quantity,
          afterQuantity: stock.quantity,
          referenceType: 'BULK_ORDER_REQUEST',
          referenceId: requestId,
          reason: 'Inventory reservation released after customer cancellation.',
        }),
      );
    }

    await stockRepository.save(stocks);
    await movementRepository.save(releaseMovements);
  }

  /**
   * Submits payment evidence for a bulk order request.
   *
   * @remarks
   * At least one payment reference must be provided: a tracking number
   * or a receipt image. Tracking numbers must be unique within the
   * same bulk order request.
   *
   * Only one receipt image is allowed per request. Multiple payment
   * receipts can be combined into a single image before submission.
   *
   * The evidence source, submitter, and submission timestamp are
   * recorded for auditing purposes.
   *
   * If evidence submission fails after the receipt image has been
   * uploaded, the newly uploaded file is removed to prevent orphaned
   * media files.
   *
   * @param requestId - The ID of the bulk order request.
   * @param userId - The ID of the customer submitting the evidence.
   * @param dto - The payment evidence data, including an optional
   * tracking number and receipt image.
   * @returns The newly created payment evidence record.
   * @throws NotFoundException If the bulk order request does not exist.
   * @throws BadRequestException If neither a tracking number nor a
   * receipt image is provided, or if the request does not allow
   * additional payment evidence.
   * @throws ConflictException If the tracking number is already
   * registered for the same request or a receipt image already exists.
   */

  async submitPaymentEvidence(
    customerId: number,
    requestId: number,
    dto: CreatePaymentEvidenceDto & { receiptMediaId?: number | null },
  ): Promise<BulkOrderRequestPaymentEvidence> {
    const trackingNumber = dto.trackingNumber?.trim() || null;
    const description = dto.description?.trim() || null;
    const receiptMediaId = dto.receiptMediaId ?? null;

    if (!trackingNumber && !receiptMediaId) {
      throw new BadRequestException(
        'A payment tracking number or receipt image is required.',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const requestRepository = manager.getRepository(BulkOrderRequest);
      const evidenceRepository = manager.getRepository(
        BulkOrderRequestPaymentEvidence,
      );

      const request = await requestRepository.findOne({
        where: {
          id: requestId,
          customer: { id: customerId },
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!request) {
        throw new NotFoundException('Bulk order request was not found.');
      }

      const allowedStatuses = [
        BulkOrderRequestStatus.AWAITING_PAYMENT,
        BulkOrderRequestStatus.PAYMENT_UNDER_REVIEW,
      ];

      if (!allowedStatuses.includes(request.status)) {
        throw new BadRequestException(
          'Payment evidence cannot be submitted for this request.',
        );
      }

      /**
       * Prevents reusing a tracking number within the same request.
       * Comparison is case-insensitive and ignores surrounding whitespace.
       */
      if (trackingNumber) {
        const duplicateTrackingNumber = await evidenceRepository
          .createQueryBuilder('evidence')
          .where('evidence.request_id = :requestId', {
            requestId: request.id,
          })
          .andWhere('UPPER(TRIM(evidence.tracking_number)) = :trackingNumber', {
            trackingNumber: trackingNumber.toUpperCase(),
          })
          .getOne();

        if (duplicateTrackingNumber) {
          throw new ConflictException(
            'This payment tracking number has already been submitted for this request.',
          );
        }
      }

      /**
       * Allows only one receipt image for the entire bulk order request.
       * All payment slips must be combined into that image.
       */
      if (receiptMediaId) {
        const existingReceipt = await evidenceRepository
          .createQueryBuilder('evidence')
          .where('evidence.request_id = :requestId', {
            requestId: request.id,
          })
          .andWhere('evidence.receipt_media_id IS NOT NULL')
          .getOne();

        if (existingReceipt) {
          throw new ConflictException(
            'Only one receipt image is allowed for this bulk order request. Please combine all payment slips into one image.',
          );
        }

        /**
         * Retrieves the media record and verifies that it belongs
         * to the private payment receipt storage.
         */
        const receiptMedia = await manager.getRepository(Media).findOne({
          where: { id: receiptMediaId },
          select: {
            id: true,
            mimeType: true,
            path: true,
          },
        });

        if (!receiptMedia) {
          throw new NotFoundException('Payment receipt image was not found.');
        }

        if (!receiptMedia.path?.startsWith('private/payment-receipts/')) {
          throw new BadRequestException(
            'The selected file is not a private payment receipt.',
          );
        }

        const allowedReceiptTypes = [
          'image/jpeg',
          'image/png',
          'image/webp',
          'image/gif',
        ];

        if (
          !receiptMedia.mimeType ||
          !allowedReceiptTypes.includes(receiptMedia.mimeType)
        ) {
          throw new BadRequestException(
            'The selected payment receipt must be a supported image.',
          );
        }
      }

      const evidence = evidenceRepository.create({
        request: { id: request.id },
        source: PaymentEvidenceSource.CUSTOMER,
        submittedBy: { id: customerId },
        trackingNumber,
        receiptMediaId,
        description,
        status: PaymentEvidenceStatus.PENDING,
      });

      const savedEvidence = await evidenceRepository.save(evidence);

      request.status = BulkOrderRequestStatus.PAYMENT_UNDER_REVIEW;

      await requestRepository.save(request);

      return savedEvidence;
    });
  }

  /**
   * Removes administrator-only fields and private storage paths
   * before returning a request through a customer-facing endpoint.
   *
   * @param request Loaded bulk order request.
   * @returns A customer-safe request representation.
   *
   * @remarks
   * Immutable delivery snapshot data takes precedence over current relations.
   * Private receipt metadata is restricted to non-sensitive fields.
   */
  private toCustomerRequest(
    request: BulkOrderRequest,
  ): CustomerBulkOrderRequest {
    const snapshot = request.deliverySnapshot;

    const address = snapshot
      ? snapshot.address
      : request.address
        ? {
            id: request.address.id,
            title: request.address.title,
            receiverName: request.address.receiverName,
            mobile: request.address.mobile,
            province: request.address.province,
            city: request.address.city,
            postalCode: request.address.postalCode,
            address: request.address.address,
          }
        : null;

    const shippingMethod = snapshot
      ? snapshot.shippingMethod
      : request.shippingMethod
        ? {
            id: request.shippingMethod.id,
            name: request.shippingMethod.name,
            price: request.shippingMethod.price,
          }
        : null;

    return {
      id: request.id,
      requestNumber: request.requestNumber,
      status: request.status,
      subtotal: request.subtotal,
      customerNote: request.customerNote,
      rejectionReason: request.rejectionReason,
      reviewedAt: request.reviewedAt,
      createdAt: request.createdAt,
      updatedAt: request.updatedAt,
      deletedAt: request.deletedAt,
      addressId: request.addressId,
      address,
      shippingMethodId: request.shippingMethodId,
      shippingMethod,
      items: request.items,
      paymentEvidences: request.paymentEvidences.map((evidence) => ({
        ...evidence,
        receiptMedia: evidence.receiptMedia
          ? {
              id: evidence.receiptMedia.id,
              mimeType: evidence.receiptMedia.mimeType,
              size: evidence.receiptMedia.size,
            }
          : null,
      })),
      trackingNumber: request.trackingNumber,
      shippedAt: request.shippedAt,
      deliveredAt: request.deliveredAt,
      couponId: request.couponId,
      couponCode: request.couponCode,
      discountAmount: request.discountAmount,
    };
  }

  /**
   * Validates the requested quantity for a product variant.
   *
   * @param variant Product variant containing order constraints.
   * @param quantity Quantity requested by the customer.
   * @throws BadRequestException If the quantity violates order constraints.
   *
   * @remarks
   * Checks the minimum order quantity and configured quantity step.
   * The online maximum is checked separately when creating the request.
   */
  private validateQuantity(variant: ProductVariant, quantity: number): void {
    const minQuantity = variant.minOrderQuantity;
    const quantityStep = variant.orderQuantityStep;

    if (quantity < minQuantity) {
      throw new BadRequestException(
        `Minimum order quantity for ${variant.sku} is ${minQuantity}.`,
      );
    }

    if (quantityStep < 1 || (quantity - minQuantity) % quantityStep !== 0) {
      throw new BadRequestException(
        `Quantity for ${variant.sku} must follow the order step of ${quantityStep}.`,
      );
    }
  }

  /**
   * Generates a unique identifier for a bulk order request.
   *
   * @returns A unique request number with the BULK prefix.
   */
  private generateRequestNumber(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const randomSuffix = randomBytes(4).toString('hex').toUpperCase();

    return `BULK-${timestamp}-${randomSuffix}`;
  }

  /**
   * Builds a human-readable title from a product variant's attribute values.
   *
   * @param variant - Product variant containing its attribute values.
   * @returns Formatted attribute values or null when no valid values exist.
   */
  private getVariantTitle(variant: ProductVariant): string | null {
    const attributeValues = variant.attributeValues ?? [];

    const titleParts = attributeValues
      .filter(
        (item) =>
          item.attributeValue?.attribute?.name && item.attributeValue?.value,
      )
      .sort(
        (first, second) =>
          (first.attributeValue.attribute.sortOrder ?? 0) -
          (second.attributeValue.attribute.sortOrder ?? 0),
      )
      .map(
        (item) =>
          `${item.attributeValue.attribute.name}: ${item.attributeValue.value}`,
      );

    return titleParts.length > 0 ? titleParts.join('، ') : null;
  }
}
