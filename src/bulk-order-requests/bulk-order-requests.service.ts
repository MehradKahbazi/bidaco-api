import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';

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

/**
 * Customer-safe representation of a bulk order request.
 *
 * Internal administrator notes and user relations are intentionally omitted.
 * Delivery information is returned from the immutable request snapshot when
 * available, with legacy relations used for older requests.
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
  >,
  never
> & {
  address: BulkOrderRequestDeliverySnapshot['address'] | null;
  shippingMethod: BulkOrderRequestDeliverySnapshot['shippingMethod'] | null;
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
   */
  constructor(
    @InjectRepository(BulkOrderRequest)
    private readonly bulkOrderRequestRepository: Repository<BulkOrderRequest>,
    private readonly dataSource: DataSource,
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
   * Creates a bulk order request from items currently stored in the customer's
   * shopping cart.
   *
   * @param customerId ID of the customer creating the request.
   * @param dto Requested variant IDs, quantities, purchase mode, delivery
   * information, idempotency data, and optional note.
   * @returns The created request with its items and delivery information.
   * @throws BadRequestException If the payload, address, shipping method,
   * purchase mode, or cart quantities are invalid.
   * @throws NotFoundException If the customer, address, or cart does not exist.
   * @throws ConflictException If the idempotency key is reused with another payload.
   *
   * @remarks
   * The customer's user row, cart, and cart items are locked before validation.
   * Every submitted variant must exist in the customer's cart.
   * Submitted quantities must exactly match the current cart quantities.
   *
   * SPLIT mode accepts only items exceeding their online order limits.
   * ALL_BULK mode accepts every cart item, but requires at least one item
   * to exceed its online order limit.
   *
   * The selected address and shipping method are copied into an immutable
   * delivery snapshot when the request is created.
   *
   * Request creation and cart item removal are atomic.
   * No inventory is reserved for bulk order requests.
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

      const request = requestRepository.create({
        requestNumber: this.generateRequestNumber(),
        idempotencyKey: dto.idempotencyKey,
        idempotencyPayloadHash: payloadHash,
        status: BulkOrderRequestStatus.AWAITING_PAYMENT,
        subtotal: subtotal.toString(),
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

  async submitPaymentEvidence(
    customerId: number,
    requestId: number,
    dto: CreatePaymentEvidenceDto,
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
       * Prevent reusing a tracking number within the same request.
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
       * Only one receipt image is allowed for the entire bulk request.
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

        const receiptMedia = await manager.getRepository(Media).findOne({
          where: { id: receiptMediaId },
          select: {
            id: true,
            mimeType: true,
          },
        });

        if (!receiptMedia) {
          throw new NotFoundException('Payment receipt image was not found.');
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
   * Removes administrator-only fields from a request before returning it
   * through a customer-facing endpoint.
   *
   * @param request Loaded bulk order request.
   * @returns A customer-safe request representation.
   *
   * @remarks
   * Immutable delivery snapshot data takes precedence over current relations.
   * Legacy requests use normalized values from their saved relations.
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
      paymentEvidences: request.paymentEvidences,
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
