import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

import { Cart } from '../cart/entities/cart.entity';
import { CartItem } from '../cart/entities/cart-item.entity';

import { Coupon } from './entities/coupon.entity';
import { CouponUsage } from './entities/coupon-usage.entity';

import { CouponType } from './enums/coupon-type.enum';
import { CouponUsageStatus } from './enums/coupon-usage-status.enum';

/**
 * Provides coupon validation, discount calculation, reservation,
 * consumption, and release operations.
 *
 * @remarks
 * Coupon usage reservations are created inside the order transaction.
 * Preview validation never reserves or consumes coupon usage.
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
   * Validates a coupon against the authenticated customer's online cart.
   *
   * @param userId - Authenticated customer identifier.
   * @param code - Coupon code entered by the customer.
   * @returns Coupon information and calculated discount preview.
   * @throws NotFoundException If the customer cart does not exist.
   * @throws BadRequestException If the coupon or cart is not eligible.
   *
   * @remarks
   * This operation is read-only and does not create a coupon usage record.
   * The coupon must be validated again when the order is created.
   */
  async validateForCart(
    userId: number,
    code: string,
  ): Promise<{
    couponId: number;
    couponCode: string;
    type: CouponType;
    value: string;
    subtotal: string;
    eligibleSubtotal: string;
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

    const onlineItems = cartItems.filter(
      (item) => item.quantity <= item.variant.maxOnlineOrderQuantity,
    );

    if (onlineItems.length === 0) {
      throw new BadRequestException(
        'Your cart does not contain any items eligible for online ordering.',
      );
    }

    const subtotal = this.calculateSubtotal(onlineItems);

    const result = await this.calculateCouponDiscount(
      this.dataSource.manager,
      userId,
      normalizedCode,
      onlineItems,
      subtotal,
      false,
    );

    const discountAmount = BigInt(result.discountAmount);
    const subtotalAfterDiscount = BigInt(subtotal) - discountAmount;

    return {
      couponId: result.coupon.id,
      couponCode: result.coupon.code,
      type: result.coupon.type,
      value: result.coupon.value,
      subtotal,
      eligibleSubtotal: result.eligibleSubtotal,
      discountAmount: result.discountAmount,
      subtotalAfterDiscount: subtotalAfterDiscount.toString(),
    };
  }

  /**
   * Reserves a coupon for an order and calculates its discount.
   *
   * @param manager - Active database transaction manager.
   * @param userId - Authenticated customer identifier.
   * @param orderId - Newly created order identifier.
   * @param code - Optional coupon code.
   * @param items - Online-eligible cart items.
   * @param subtotal - Complete online order subtotal.
   * @returns Coupon snapshot and calculated discount amount.
   *
   * @remarks
   * The coupon row is locked before checking usage limits.
   * This serializes reservations for the same coupon and prevents
   * concurrent requests from exceeding global or per-user limits.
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

    const result = await this.calculateCouponDiscount(
      manager,
      userId,
      code.trim().toUpperCase(),
      items,
      subtotal,
      true,
    );

    const usageRepository = manager.getRepository(CouponUsage);

    const usage = usageRepository.create({
      couponId: result.coupon.id,
      orderId,
      userId,
      discountAmount: result.discountAmount,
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
   * Calculates and validates a coupon for a set of cart items.
   *
   * @param manager - Entity manager used for database queries.
   * @param userId - Authenticated customer identifier.
   * @param code - Normalized coupon code.
   * @param items - Online-eligible cart items with product categories loaded.
   * @param subtotal - Complete online order subtotal.
   * @param lockCoupon - Whether to acquire a write lock on the coupon row.
   * @returns Validated coupon and calculated discount information.
   * @throws BadRequestException If coupon conditions are not satisfied.
   */
  private async calculateCouponDiscount(
    manager: EntityManager,
    userId: number,
    code: string,
    items: CartItem[],
    subtotal: string,
    lockCoupon: boolean,
  ): Promise<{
    coupon: Coupon;
    eligibleSubtotal: string;
    discountAmount: string;
  }> {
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

    const coupon = await couponQuery.getOne();

    if (!coupon) {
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

    if (
      coupon.minOrderAmount !== null &&
      BigInt(subtotal) < BigInt(coupon.minOrderAmount)
    ) {
      throw new BadRequestException(
        'The order subtotal does not meet the minimum amount required by this coupon.',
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
      coupon.couponProducts.map((item) => item.productId),
    );

    const categoryIds = new Set(
      coupon.couponCategories.map((item) => item.categoryId),
    );

    const hasRestrictions = productIds.size > 0 || categoryIds.size > 0;

    const eligibleItems = hasRestrictions
      ? items.filter((item) => {
          const product = item.variant.product;

          if (productIds.has(product.id)) {
            return true;
          }

          return (product.categories ?? []).some((category) =>
            categoryIds.has(category.id),
          );
        })
      : items;

    if (eligibleItems.length === 0) {
      throw new BadRequestException(
        'This coupon is not applicable to the products in your order.',
      );
    }

    const eligibleSubtotal = this.calculateSubtotal(eligibleItems);
    const eligibleAmount = BigInt(eligibleSubtotal);

    if (eligibleAmount <= 0n) {
      throw new BadRequestException(
        'The eligible order amount must be greater than zero.',
      );
    }

    let discountAmount =
      coupon.type === CouponType.PERCENTAGE
        ? (eligibleAmount * BigInt(coupon.value)) / 100n
        : BigInt(coupon.value);

    if (
      coupon.type === CouponType.PERCENTAGE &&
      coupon.maxDiscountAmount !== null
    ) {
      const maximumDiscount = BigInt(coupon.maxDiscountAmount);

      if (discountAmount > maximumDiscount) {
        discountAmount = maximumDiscount;
      }
    }

    if (discountAmount > eligibleAmount) {
      discountAmount = eligibleAmount;
    }

    if (discountAmount <= 0n) {
      throw new BadRequestException('The calculated coupon discount is zero.');
    }

    return {
      coupon,
      eligibleSubtotal,
      discountAmount: discountAmount.toString(),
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
   * Finalizes a reserved coupon usage after order confirmation.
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
   * Releases a reserved coupon usage when its pending order is canceled.
   *
   * @param manager - Active database transaction manager.
   * @param orderId - Canceled order identifier.
   * @returns Resolves after releasing the reservation.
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
        'The coupon associated with this order could not be found.',
      );
    }

    usage.status = CouponUsageStatus.RELEASED;
    coupon.usedCount = Math.max(0, coupon.usedCount - 1);

    await manager.getRepository(CouponUsage).save(usage);
    await manager.getRepository(Coupon).save(coupon);
  }
}
