import { Check, Column, Entity, Index, OneToMany } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities';

import { CouponType } from '../enums/coupon-type.enum';
import { CouponProduct } from './coupon-product.entity';
import { CouponCategory } from './coupon-category.entity';
import { CouponUsage } from './coupon-usage.entity';

/**
 * Represents a discount coupon that customers can apply during checkout.
 *
 * @remarks
 * Coupons support percentage-based and fixed-amount discounts.
 *
 * Each coupon can optionally define:
 * - A minimum order subtotal.
 * - A maximum discount amount.
 * - A global usage limit.
 * - A per-customer usage limit.
 * - An activation and expiration date.
 * - Product and category eligibility restrictions.
 *
 * The usedCount field tracks active coupon reservations and finalized
 * coupon usages. Released reservations must decrement this counter.
 */
@Entity('coupons')
@Index(['code'], { unique: true })
@Check(
  "(`type` = 'PERCENTAGE' AND `value` > 0 AND `value` <= 100) OR (`type` = 'FIXED' AND `value` > 0)",
)
@Check('`min_order_amount` IS NULL OR `min_order_amount` >= 0')
@Check('`max_discount_amount` IS NULL OR `max_discount_amount` >= 0')
@Check('`usage_limit` IS NULL OR `usage_limit` > 0')
@Check('`used_count` >= 0')
@Check('`usage_limit` IS NULL OR `used_count` <= `usage_limit`')
@Check('`per_user_limit` IS NULL OR `per_user_limit` > 0')
@Check(
  '`starts_at` IS NULL OR `expires_at` IS NULL OR `starts_at` <= `expires_at`',
)
export class Coupon extends AppBaseEntity {
  /**
   * Unique customer-facing coupon code.
   *
   * Stored in uppercase to ensure consistent coupon lookup
   * regardless of the casing used during checkout.
   */
  @Column({ length: 80 })
  code: string;

  /**
   * Discount calculation strategy.
   *
   * Supported values are defined by CouponType:
   * - PERCENTAGE: Calculates a percentage of the eligible subtotal.
   * - FIXED: Applies a fixed discount amount.
   */
  @Column({
    type: 'enum',
    enum: CouponType,
  })
  type: CouponType;

  /**
   * Configured discount value.
   *
   * For percentage coupons, this represents a percentage between 1 and 100.
   * For fixed coupons, this represents the discount amount in the
   * application's currency unit.
   *
   * Stored as a decimal string to avoid floating-point precision issues.
   */
  @Column({
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  value: string;

  /**
   * Minimum eligible order subtotal required to apply this coupon.
   *
   * A null value means that no minimum subtotal is required.
   */
  @Column({
    name: 'min_order_amount',
    type: 'decimal',
    precision: 15,
    scale: 0,
    nullable: true,
  })
  minOrderAmount: string | null;

  /**
   * Maximum discount amount allowed for percentage-based coupons.
   *
   * A null value means that the percentage discount is not subject
   * to an additional maximum discount amount.
   */
  @Column({
    name: 'max_discount_amount',
    type: 'decimal',
    precision: 15,
    scale: 0,
    nullable: true,
  })
  maxDiscountAmount: string | null;

  /**
   * Maximum number of times this coupon can be used across all customers.
   *
   * A null value means that the coupon has no global usage limit.
   */
  @Column({
    name: 'usage_limit',
    type: 'int',
    nullable: true,
  })
  usageLimit: number | null;

  /**
   * Number of currently reserved and finalized coupon usages.
   *
   * Increased when a coupon is reserved for an order and decreased
   * when a pending order releases its reservation.
   */
  @Column({
    name: 'used_count',
    default: 0,
  })
  usedCount: number;

  /**
   * Maximum number of times one customer can use this coupon.
   *
   * A null value means that there is no per-customer usage limit.
   */
  @Column({
    name: 'per_user_limit',
    type: 'int',
    nullable: true,
  })
  perUserLimit: number | null;

  /**
   * Date and time when the coupon becomes available.
   *
   * A null value means that the coupon has no scheduled start date.
   */
  @Column({
    name: 'starts_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  startsAt: Date | null;

  /**
   * Date and time when the coupon expires.
   *
   * A null value means that the coupon does not have an expiration date.
   */
  @Column({
    name: 'expires_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  expiresAt: Date | null;

  /**
   * Determines whether customers can currently use this coupon.
   *
   * Inactive coupons cannot be applied even when their validity period
   * and usage limits would otherwise allow them.
   */
  @Column({
    default: true,
  })
  active: boolean;

  /**
   * Product-specific eligibility assignments.
   *
   * When product restrictions are configured, the coupon can be applied
   * to eligible products assigned through CouponProduct.
   */
  @OneToMany(() => CouponProduct, (item) => item.coupon)
  couponProducts: CouponProduct[];

  /**
   * Category-specific eligibility assignments.
   *
   * When category restrictions are configured, products belonging
   * to the assigned categories can qualify for this coupon.
   */
  @OneToMany(() => CouponCategory, (item) => item.coupon)
  couponCategories: CouponCategory[];

  /**
   * Coupon usage records associated with customer orders.
   *
   * Usage records preserve the history of coupon reservations,
   * successful consumption, and released reservations.
   */
  @OneToMany(() => CouponUsage, (usage) => usage.coupon)
  usages: CouponUsage[];
}
