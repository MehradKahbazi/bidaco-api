import { BadRequestException, Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';

import { CartItem } from '../cart/entities/cart-item.entity';
import { Coupon } from './entities/coupon.entity';
import { CouponUsage } from './entities/coupon-usage.entity';
import { CouponType } from './enums/coupon-type.enum';
import { CouponUsageStatus } from './enums/coupon-usage-status.enum';

/**
 * Provides transactional coupon validation, discount calculation,
 * reservation, consumption, and release operations.
 */
@Injectable()
export class DiscountsService {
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

    const normalizedCode = code.trim().toUpperCase();

    const coupon = await manager
      .getRepository(Coupon)
      .createQueryBuilder('coupon')
      .leftJoinAndSelect('coupon.couponProducts', 'couponProduct')
      .leftJoinAndSelect('coupon.couponCategories', 'couponCategory')
      .where('coupon.code = :code', { code: normalizedCode })
      .andWhere('coupon.active = :active', { active: true })
      .setLock('pessimistic_write')
      .getOne();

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
      const activeCustomerUsageCount = await manager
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

      if (activeCustomerUsageCount >= coupon.perUserLimit) {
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

    const eligibleSubtotal = eligibleItems.reduce(
      (total, item) =>
        total + BigInt(item.variant.price) * BigInt(item.quantity),
      0n,
    );

    if (eligibleSubtotal <= 0n) {
      throw new BadRequestException(
        'The eligible order amount must be greater than zero.',
      );
    }

    let discountAmount =
      coupon.type === CouponType.PERCENTAGE
        ? (eligibleSubtotal * BigInt(coupon.value)) / 100n
        : BigInt(coupon.value);

    if (
      coupon.type === CouponType.PERCENTAGE &&
      coupon.maxDiscountAmount !== null
    ) {
      discountAmount = [
        discountAmount,
        BigInt(coupon.maxDiscountAmount),
      ].reduce((first, second) => (first < second ? first : second));
    }

    if (discountAmount > eligibleSubtotal) {
      discountAmount = eligibleSubtotal;
    }

    if (discountAmount <= 0n) {
      throw new BadRequestException('The calculated coupon discount is zero.');
    }

    const usageRepository = manager.getRepository(CouponUsage);

    const usage = usageRepository.create({
      couponId: coupon.id,
      orderId,
      userId,
      discountAmount: discountAmount.toString(),
      status: CouponUsageStatus.RESERVED,
    });

    await usageRepository.save(usage);

    coupon.usedCount += 1;
    await manager.getRepository(Coupon).save(coupon);

    return {
      couponId: coupon.id,
      couponCode: coupon.code,
      discountAmount: discountAmount.toString(),
    };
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
