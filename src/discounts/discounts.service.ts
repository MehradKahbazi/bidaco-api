import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

import { Cart } from '../cart/entities/cart.entity';
import { CartItem } from '../cart/entities/cart-item.entity';
import { Order } from '../orders/entities/order.entity';
import { OrderStatus } from '../orders/enums/order-status.enum';
import { BulkOrderRequest } from '../bulk-order-requests/entities/bulk-order-request.entity';
import { BulkOrderRequestStatus } from '../bulk-order-requests/enums/bulk-order-request-status.enum';

import { Coupon } from './entities/coupon.entity';
import { CouponUsage } from './entities/coupon-usage.entity';

import { CouponType } from './enums/coupon-type.enum';
import { CouponApplicability } from './enums/coupon-applicability.enum';
import { CouponUsageStatus } from './enums/coupon-usage-status.enum';

/**
 * Contains the calculated discount allocation for one checkout.
 */
interface CouponDiscountAllocation {
  coupon: Coupon;
  eligibleRetailSubtotal: string;
  eligibleBulkSubtotal: string;
  retailDiscountAmount: string;
  bulkDiscountAmount: string;
  discountAmount: string;
}

/**
 * Provides coupon validation, discount calculation, reservation,
 * consumption, and release operations.
 *
 * @remarks
 * A coupon is reserved once per complete checkout. Retail orders and bulk
 * requests share the same usage record and retain their individual
 * discount allocations.
 */
@Injectable()
export class DiscountsService {
  /**
   * Creates the discounts service.
   *
   * @param dataSource - TypeORM data source.
   */
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Validates a coupon against all purchase types in the customer's checkout.
   *
   * @param userId - Authenticated customer identifier.
   * @param code - Coupon code entered by the customer.
   * @param purchaseMode - Selected checkout purchase mode.
   * @returns Coupon information and calculated discount preview.
   * @throws NotFoundException If the customer cart does not exist.
   * @throws BadRequestException If the coupon or cart is not eligible.
   *
   * @remarks
   * SPLIT classifies cart lines using each variant's online purchase limit.
   * ALL_BULK treats every cart line as a bulk purchase.
   * This operation does not reserve coupon usage.
   */
  async validateForCart(
    userId: number,
    code: string,
    purchaseMode: 'SPLIT' | 'ALL_BULK' = 'SPLIT',
  ): Promise<{
    couponId: number;
    couponCode: string;
    type: CouponType;
    value: string;
    subtotal: string;
    eligibleSubtotal: string;
    retailDiscountAmount: string;
    bulkDiscountAmount: string;
    discountAmount: string;
    subtotalAfterDiscount: string;
  }> {
    const normalizedCode = code.trim().toUpperCase();

    const cart = await this.dataSource
      .getRepository(Cart)
      .createQueryBuilder('cart')
      .innerJoin('cart.user', 'user')
      .where('user.id = :userId', { userId })
      .getOne();

    if (!cart) {
      throw new NotFoundException('Cart not found.');
    }

    const cartItems = await this.dataSource
      .getRepository(CartItem)
      .createQueryBuilder('cartItem')
      .innerJoin('cartItem.cart', 'cart')
      .innerJoinAndSelect('cartItem.variant', 'variant')
      .innerJoinAndSelect('variant.product', 'product')
      .leftJoinAndSelect('product.categories', 'category')
      .where('cart.id = :cartId', { cartId: cart.id })
      .orderBy('cartItem.id', 'ASC')
      .getMany();

    if (cartItems.length === 0) {
      throw new BadRequestException('Your cart is empty.');
    }

    const retailItems =
      purchaseMode === 'ALL_BULK'
        ? []
        : cartItems.filter(
            (item) => item.quantity <= item.variant.maxOnlineOrderQuantity,
          );

    const bulkItems =
      purchaseMode === 'ALL_BULK'
        ? cartItems
        : cartItems.filter(
            (item) => item.quantity > item.variant.maxOnlineOrderQuantity,
          );

    const result = await this.calculateCheckoutDiscount(
      this.dataSource.manager,
      userId,
      normalizedCode,
      retailItems,
      bulkItems,
      false,
    );

    const subtotal = this.calculateSubtotal(cartItems);
    const discountAmount = BigInt(result.discountAmount);

    return {
      couponId: result.coupon.id,
      couponCode: result.coupon.code,
      type: result.coupon.type,
      value: result.coupon.value,
      subtotal,
      eligibleSubtotal: (
        BigInt(result.eligibleRetailSubtotal) +
        BigInt(result.eligibleBulkSubtotal)
      ).toString(),
      retailDiscountAmount: result.retailDiscountAmount,
      bulkDiscountAmount: result.bulkDiscountAmount,
      discountAmount: result.discountAmount,
      subtotalAfterDiscount: (BigInt(subtotal) - discountAmount).toString(),
    };
  }

  /**
   * Calculates and reserves one coupon usage for the complete checkout.
   *
   * @param manager - Active database transaction manager.
   * @param userId - Authenticated customer identifier.
   * @param checkoutIdempotencyKey - Shared identifier for the complete checkout.
   * @param code - Optional coupon code.
   * @param retailItems - Cart items eligible for online ordering.
   * @param bulkItems - Cart items submitted through the bulk workflow.
   * @param orderId - Optional created online order identifier.
   * @param bulkOrderRequestId - Optional created bulk request identifier.
   * @returns Coupon snapshot and discount allocation for both purchase types.
   * @throws BadRequestException If the coupon is invalid or ineligible.
   * @throws ConflictException If the checkout key is already associated with another coupon.
   *
   * @remarks
   * The first operation creates the shared usage record. The second operation
   * attaches its order or bulk request to that existing record without
   * incrementing coupon usage again.
   */
  async reserveForCheckout(
    manager: EntityManager,
    userId: number,
    checkoutIdempotencyKey: string,
    code: string | undefined,
    retailItems: CartItem[],
    bulkItems: CartItem[],
    orderId?: number,
    bulkOrderRequestId?: number,
  ): Promise<{
    couponId: number | null;
    couponCode: string | null;
    retailDiscountAmount: string;
    bulkDiscountAmount: string;
    discountAmount: string;
  }> {
    if (!code) {
      return {
        couponId: null,
        couponCode: null,
        retailDiscountAmount: '0',
        bulkDiscountAmount: '0',
        discountAmount: '0',
      };
    }

    const normalizedCode = code.trim().toUpperCase();

    const couponQuery = manager
      .getRepository(Coupon)
      .createQueryBuilder('coupon')
      .leftJoinAndSelect('coupon.couponProducts', 'couponProduct')
      .leftJoinAndSelect('coupon.couponCategories', 'couponCategory')
      .where('coupon.code = :code', { code: normalizedCode })
      .andWhere('coupon.active = :active', { active: true })
      .setLock('pessimistic_write');

    const coupon = await couponQuery.getOne();

    if (!coupon) {
      throw new BadRequestException(
        'The supplied coupon code is invalid or inactive.',
      );
    }

    const usageRepository = manager.getRepository(CouponUsage);

    const existingUsage = await usageRepository
      .createQueryBuilder('usage')
      .where('usage.userId = :userId', { userId })
      .andWhere('usage.checkoutIdempotencyKey = :checkoutIdempotencyKey', {
        checkoutIdempotencyKey,
      })
      .setLock('pessimistic_write')
      .getOne();

    if (existingUsage) {
      if (existingUsage.couponId !== coupon.id) {
        throw new ConflictException(
          'This checkout has already reserved a different coupon.',
        );
      }

      if (
        orderId !== undefined &&
        existingUsage.orderId !== null &&
        existingUsage.orderId !== orderId
      ) {
        throw new ConflictException(
          'This checkout coupon is already linked to another order.',
        );
      }

      if (
        bulkOrderRequestId !== undefined &&
        existingUsage.bulkOrderRequestId !== null &&
        existingUsage.bulkOrderRequestId !== bulkOrderRequestId
      ) {
        throw new ConflictException(
          'This checkout coupon is already linked to another bulk request.',
        );
      }

      if (existingUsage.status === CouponUsageStatus.RELEASED) {
        throw new ConflictException(
          'The coupon reservation for this checkout has already been released.',
        );
      }

      if (orderId !== undefined) {
        existingUsage.orderId = orderId;
      }

      if (bulkOrderRequestId !== undefined) {
        existingUsage.bulkOrderRequestId = bulkOrderRequestId;
      }

      await usageRepository.save(existingUsage);

      return {
        couponId: coupon.id,
        couponCode: coupon.code,
        retailDiscountAmount: existingUsage.retailDiscountAmount,
        bulkDiscountAmount: existingUsage.bulkDiscountAmount,
        discountAmount: existingUsage.discountAmount,
      };
    }

    const result = await this.calculateCheckoutDiscount(
      manager,
      userId,
      normalizedCode,
      retailItems,
      bulkItems,
      true,
      coupon,
    );

    const usage = usageRepository.create({
      couponId: coupon.id,
      orderId: orderId ?? null,
      bulkOrderRequestId: bulkOrderRequestId ?? null,
      checkoutIdempotencyKey,
      userId,
      discountAmount: result.discountAmount,
      retailDiscountAmount: result.retailDiscountAmount,
      bulkDiscountAmount: result.bulkDiscountAmount,
      status: CouponUsageStatus.RESERVED,
    });

    await usageRepository.save(usage);

    coupon.usedCount += 1;

    await manager.getRepository(Coupon).save(coupon);

    return {
      couponId: coupon.id,
      couponCode: coupon.code,
      retailDiscountAmount: result.retailDiscountAmount,
      bulkDiscountAmount: result.bulkDiscountAmount,
      discountAmount: result.discountAmount,
    };
  }

  /**
   * Reserves a coupon for an existing online-order workflow.
   *
   * @param manager - Active database transaction manager.
   * @param userId - Authenticated customer identifier.
   * @param orderId - Newly created order identifier.
   * @param code - Optional coupon code.
   * @param items - Online-eligible cart items.
   * @param subtotal - Online order subtotal.
   * @returns Coupon snapshot and calculated discount amount.
   *
   * @remarks
   * Kept temporarily for compatibility with callers being migrated
   * to reserveForCheckout.
   */
  async reserveForOrder(
    manager: EntityManager,
    userId: number,
    orderId: number,
    code: string | undefined,
    items: CartItem[],
    subtotal: string,
  ): Promise<{
    couponId: number | null;
    couponCode: string | null;
    discountAmount: string;
  }> {
    if (!code) {
      return {
        couponId: null,
        couponCode: null,
        discountAmount: '0',
      };
    }

    const result = await this.calculateCheckoutDiscount(
      manager,
      userId,
      code.trim().toUpperCase(),
      items,
      [],
      true,
    );

    if (BigInt(subtotal) !== BigInt(this.calculateSubtotal(items))) {
      throw new ConflictException(
        'The online order subtotal changed during coupon reservation.',
      );
    }

    const usageRepository = manager.getRepository(CouponUsage);

    const usage = usageRepository.create({
      couponId: result.coupon.id,
      orderId,
      userId,
      discountAmount: result.discountAmount,
      retailDiscountAmount: result.retailDiscountAmount,
      bulkDiscountAmount: '0',
      status: CouponUsageStatus.RESERVED,
    });

    await usageRepository.save(usage);

    result.coupon.usedCount += 1;

    await manager.getRepository(Coupon).save(result.coupon);

    return {
      couponId: result.coupon.id,
      couponCode: result.coupon.code,
      discountAmount: result.discountAmount,
    };
  }

  /**
   * Calculates coupon eligibility and discount allocation for both
   * retail and bulk cart portions.
   *
   * @param manager - Entity manager used for database queries.
   * @param userId - Authenticated customer identifier.
   * @param code - Normalized coupon code.
   * @param retailItems - Retail cart items.
   * @param bulkItems - Bulk cart items.
   * @param lockCoupon - Whether to lock the coupon row.
   * @param lockedCoupon - Previously loaded and locked coupon, if available.
   * @returns Validated coupon and its discount allocation.
   * @throws BadRequestException If coupon conditions are not satisfied.
   */
  private async calculateCheckoutDiscount(
    manager: EntityManager,
    userId: number,
    code: string,
    retailItems: CartItem[],
    bulkItems: CartItem[],
    lockCoupon: boolean,
    lockedCoupon?: Coupon,
  ): Promise<CouponDiscountAllocation> {
    let coupon = lockedCoupon;

    if (!coupon) {
      const couponQuery = manager
        .getRepository(Coupon)
        .createQueryBuilder('coupon')
        .leftJoinAndSelect('coupon.couponProducts', 'couponProduct')
        .leftJoinAndSelect('coupon.couponCategories', 'couponCategory')
        .where('coupon.code = :code', { code })
        .andWhere('coupon.active = :active', { active: true });

      if (lockCoupon) {
        couponQuery.setLock('pessimistic_write');
      }

      coupon = (await couponQuery.getOne()) ?? undefined;
    }

    if (!coupon || !coupon.active) {
      throw new BadRequestException(
        'The supplied coupon code is invalid or inactive.',
      );
    }

    const now = new Date();

    if (coupon.startsAt && coupon.startsAt > now) {
      throw new BadRequestException('This coupon is not active yet.');
    }

    if (coupon.expiresAt && coupon.expiresAt < now) {
      throw new BadRequestException('This coupon has expired.');
    }

    if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
      throw new BadRequestException('This coupon has reached its usage limit.');
    }

    const allItems = [...retailItems, ...bulkItems];
    const totalSubtotal = BigInt(this.calculateSubtotal(allItems));

    if (totalSubtotal <= 0n) {
      throw new BadRequestException(
        'The combined checkout subtotal must be greater than zero.',
      );
    }

    if (
      coupon.minOrderAmount !== null &&
      totalSubtotal < BigInt(coupon.minOrderAmount)
    ) {
      throw new BadRequestException(
        'The combined checkout subtotal does not meet the minimum amount required by this coupon.',
      );
    }

    if (coupon.perUserLimit !== null) {
      const customerUsageCount = await manager
        .getRepository(CouponUsage)
        .createQueryBuilder('usage')
        .where('usage.couponId = :couponId', {
          couponId: coupon.id,
        })
        .andWhere('usage.userId = :userId', { userId })
        .andWhere('usage.status IN (:...statuses)', {
          statuses: [CouponUsageStatus.RESERVED, CouponUsageStatus.CONSUMED],
        })
        .getCount();

      if (customerUsageCount >= coupon.perUserLimit) {
        throw new BadRequestException(
          'You have already reached the usage limit for this coupon.',
        );
      }
    }

    const productIds = new Set(
      (coupon.couponProducts ?? []).map((item) => item.productId),
    );

    const categoryIds = new Set(
      (coupon.couponCategories ?? []).map((item) => item.categoryId),
    );

    const hasRestrictions = productIds.size > 0 || categoryIds.size > 0;

    const matchesProductRestrictions = (item: CartItem): boolean => {
      if (!hasRestrictions) {
        return true;
      }

      const product = item.variant.product;

      if (productIds.has(product.id)) {
        return true;
      }

      return (product.categories ?? []).some((category) =>
        categoryIds.has(category.id),
      );
    };

    const retailEligibleItems =
      coupon.applicability === CouponApplicability.BULK
        ? []
        : retailItems.filter(matchesProductRestrictions);

    const bulkEligibleItems =
      coupon.applicability === CouponApplicability.RETAIL
        ? []
        : bulkItems.filter(matchesProductRestrictions);

    const eligibleRetailSubtotal = BigInt(
      this.calculateSubtotal(retailEligibleItems),
    );

    const eligibleBulkSubtotal = BigInt(
      this.calculateSubtotal(bulkEligibleItems),
    );

    const eligibleSubtotal = eligibleRetailSubtotal + eligibleBulkSubtotal;

    if (eligibleSubtotal <= 0n) {
      throw new BadRequestException(
        'This coupon is not applicable to the products and purchase types in your checkout.',
      );
    }

    let totalDiscount =
      coupon.type === CouponType.PERCENTAGE
        ? (eligibleSubtotal * BigInt(coupon.value)) / 100n
        : BigInt(coupon.value);

    if (coupon.maxDiscountAmount !== null) {
      const maximumDiscount = BigInt(coupon.maxDiscountAmount);

      if (totalDiscount > maximumDiscount) {
        totalDiscount = maximumDiscount;
      }
    }

    if (totalDiscount > eligibleSubtotal) {
      totalDiscount = eligibleSubtotal;
    }

    if (totalDiscount <= 0n) {
      throw new BadRequestException('The calculated coupon discount is zero.');
    }

    let retailDiscount = 0n;
    let bulkDiscount = 0n;

    if (eligibleRetailSubtotal > 0n && eligibleBulkSubtotal > 0n) {
      retailDiscount =
        (totalDiscount * eligibleRetailSubtotal) / eligibleSubtotal;
      bulkDiscount = totalDiscount - retailDiscount;
    } else if (eligibleRetailSubtotal > 0n) {
      retailDiscount = totalDiscount;
    } else {
      bulkDiscount = totalDiscount;
    }

    return {
      coupon,
      eligibleRetailSubtotal: eligibleRetailSubtotal.toString(),
      eligibleBulkSubtotal: eligibleBulkSubtotal.toString(),
      retailDiscountAmount: retailDiscount.toString(),
      bulkDiscountAmount: bulkDiscount.toString(),
      discountAmount: totalDiscount.toString(),
    };
  }

  /**
   * Calculates the subtotal of cart items using integer arithmetic.
   *
   * @param items - Cart items whose variant prices and quantities are used.
   * @returns Subtotal represented as a decimal integer string.
   */
  private calculateSubtotal(items: CartItem[]): string {
    return items
      .reduce(
        (total, item) =>
          total + BigInt(item.variant.price) * BigInt(item.quantity),
        0n,
      )
      .toString();
  }

  /**
   * Finalizes a reserved coupon usage after online order confirmation.
   *
   * @param manager - Active database transaction manager.
   * @param orderId - Confirmed order identifier.
   * @returns Resolves after the usage is consumed or when no usage exists.
   */
  async consumeReservation(
    manager: EntityManager,
    orderId: number,
  ): Promise<void> {
    const usage = await manager
      .getRepository(CouponUsage)
      .createQueryBuilder('usage')
      .where('usage.orderId = :orderId', { orderId })
      .setLock('pessimistic_write')
      .getOne();

    if (!usage || usage.status !== CouponUsageStatus.RESERVED) {
      return;
    }

    usage.status = CouponUsageStatus.CONSUMED;

    await manager.getRepository(CouponUsage).save(usage);
  }

  /**
   * Finalizes a reserved coupon usage after a bulk request is confirmed.
   *
   * @param manager - Active database transaction manager.
   * @param bulkOrderRequestId - Confirmed bulk request identifier.
   * @returns Resolves after the usage is consumed or when no usage exists.
   */
  async consumeReservationByBulkRequest(
    manager: EntityManager,
    bulkOrderRequestId: number,
  ): Promise<void> {
    const usage = await manager
      .getRepository(CouponUsage)
      .createQueryBuilder('usage')
      .where('usage.bulkOrderRequestId = :bulkOrderRequestId', {
        bulkOrderRequestId,
      })
      .setLock('pessimistic_write')
      .getOne();

    if (!usage || usage.status !== CouponUsageStatus.RESERVED) {
      return;
    }

    usage.status = CouponUsageStatus.CONSUMED;

    await manager.getRepository(CouponUsage).save(usage);
  }

  /**
   * Releases a reserved coupon usage when an online order is canceled.
   *
   * The reservation remains active if the associated bulk request is still
   * active. A completed bulk request consumes the shared usage permanently.
   *
   * @param manager - Active database transaction manager.
   * @param orderId - Canceled order identifier.
   * @returns Resolves after applying the appropriate usage lifecycle transition.
   * @throws BadRequestException If the associated coupon cannot be found.
   */
  async releaseReservation(
    manager: EntityManager,
    orderId: number,
  ): Promise<void> {
    const usage = await manager
      .getRepository(CouponUsage)
      .createQueryBuilder('usage')
      .where('usage.orderId = :orderId', { orderId })
      .setLock('pessimistic_write')
      .getOne();

    if (!usage || usage.status !== CouponUsageStatus.RESERVED) {
      return;
    }

    if (usage.bulkOrderRequestId !== null) {
      const bulkRequest = await manager
        .getRepository(BulkOrderRequest)
        .findOne({
          where: { id: usage.bulkOrderRequestId },
        });

      if (
        bulkRequest &&
        [
          BulkOrderRequestStatus.CONFIRMED,
          BulkOrderRequestStatus.SHIPPED,
          BulkOrderRequestStatus.DELIVERED,
        ].includes(bulkRequest.status)
      ) {
        usage.status = CouponUsageStatus.CONSUMED;
        await manager.getRepository(CouponUsage).save(usage);
        return;
      }

      if (
        bulkRequest &&
        ![
          BulkOrderRequestStatus.CANCELLED,
          BulkOrderRequestStatus.REJECTED,
        ].includes(bulkRequest.status)
      ) {
        return;
      }
    }

    await this.releaseUsageRecord(manager, usage);
  }

  /**
   * Releases a reserved coupon usage when a bulk request is canceled or rejected.
   *
   * The reservation remains active if its online order is still active.
   * A confirmed or later-stage order consumes the shared usage permanently.
   *
   * @param manager - Active database transaction manager.
   * @param bulkOrderRequestId - Canceled or rejected bulk request identifier.
   * @returns Resolves after applying the appropriate usage lifecycle transition.
   * @throws BadRequestException If the associated coupon cannot be found.
   */
  async releaseReservationByBulkRequest(
    manager: EntityManager,
    bulkOrderRequestId: number,
  ): Promise<void> {
    const usage = await manager
      .getRepository(CouponUsage)
      .createQueryBuilder('usage')
      .where('usage.bulkOrderRequestId = :bulkOrderRequestId', {
        bulkOrderRequestId,
      })
      .setLock('pessimistic_write')
      .getOne();

    if (!usage || usage.status !== CouponUsageStatus.RESERVED) {
      return;
    }

    if (usage.orderId !== null) {
      const order = await manager.getRepository(Order).findOne({
        where: { id: usage.orderId },
      });

      if (order && order.status !== OrderStatus.CANCELED) {
        if (order.status !== OrderStatus.PENDING) {
          usage.status = CouponUsageStatus.CONSUMED;
          await manager.getRepository(CouponUsage).save(usage);
        }

        return;
      }
    }

    await this.releaseUsageRecord(manager, usage);
  }

  /**
   * Releases a coupon usage record and decrements its coupon usage counter.
   *
   * @param manager - Active database transaction manager.
   * @param usage - Reserved coupon usage record.
   * @returns Resolves after the usage and coupon counter are updated.
   * @throws BadRequestException If the associated coupon cannot be found.
   */
  private async releaseUsageRecord(
    manager: EntityManager,
    usage: CouponUsage,
  ): Promise<void> {
    const coupon = await manager
      .getRepository(Coupon)
      .createQueryBuilder('coupon')
      .where('coupon.id = :couponId', {
        couponId: usage.couponId,
      })
      .setLock('pessimistic_write')
      .getOne();

    if (!coupon) {
      throw new BadRequestException(
        'The coupon associated with this checkout could not be found.',
      );
    }

    usage.status = CouponUsageStatus.RELEASED;
    coupon.usedCount = Math.max(0, coupon.usedCount - 1);

    await manager.getRepository(CouponUsage).save(usage);
    await manager.getRepository(Coupon).save(coupon);
  }
}
