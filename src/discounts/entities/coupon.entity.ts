import { Check, Column, Entity, Index, OneToMany } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities';

import { CouponType } from '../enums/coupon-type.enum';
import { CouponApplicability } from '../enums/coupon-applicability.enum';
import { CouponProduct } from './coupon-product.entity';
import { CouponCategory } from './coupon-category.entity';
import { CouponUsage } from './coupon-usage.entity';

/**
 * Represents a discount coupon that customers can apply during checkout.
 *
 * @remarks
 * Coupons support percentage-based and fixed-amount discounts.
 * Applicability determines which purchase types can receive the discount.
 *
 * Product and category restrictions are evaluated independently
 * from purchase-type applicability.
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
   */
  @Column({ length: 80 })
  code: string;

  /**
   * Discount calculation strategy.
   */
  @Column({
    type: 'enum',
    enum: CouponType,
  })
  type: CouponType;

  /**
   * Purchase types eligible for this coupon.
   *
   * BOTH preserves the behavior of existing coupons.
   */
  @Column({
    type: 'enum',
    enum: CouponApplicability,
    default: CouponApplicability.BOTH,
  })
  applicability: CouponApplicability;

  /**
   * Configured discount value.
   *
   * Percentage values range from 1 to 100.
   * Fixed values represent an amount in the application's currency unit.
   */
  @Column({
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  value: string;

  /**
   * Minimum combined goods subtotal required to apply this coupon.
   *
   * Shipping costs are excluded from this threshold.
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
   * Maximum discount amount allowed for this coupon.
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
   */
  @Column({
    name: 'usage_limit',
    type: 'int',
    nullable: true,
  })
  usageLimit: number | null;

  /**
   * Number of currently reserved and finalized coupon usages.
   */
  @Column({
    name: 'used_count',
    default: 0,
  })
  usedCount: number;

  /**
   * Maximum number of times one customer can use this coupon.
   */
  @Column({
    name: 'per_user_limit',
    type: 'int',
    nullable: true,
  })
  perUserLimit: number | null;

  /**
   * Date and time when the coupon becomes available.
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
   */
  @Column({
    default: true,
  })
  active: boolean;

  /**
   * Product-specific eligibility assignments.
   */
  @OneToMany(() => CouponProduct, (item) => item.coupon)
  couponProducts: CouponProduct[];

  /**
   * Category-specific eligibility assignments.
   */
  @OneToMany(() => CouponCategory, (item) => item.coupon)
  couponCategories: CouponCategory[];

  /**
   * Coupon usage records associated with customer checkouts.
   */
  @OneToMany(() => CouponUsage, (usage) => usage.coupon)
  usages: CouponUsage[];
}
