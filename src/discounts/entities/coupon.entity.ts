import { Check, Column, Entity, Index, OneToMany } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { CouponType } from '../enums/coupon-type.enum';
import { CouponProduct } from './coupon-product.entity';
import { CouponCategory } from './coupon-category.entity';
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
/**
 * Represents a constrained discount code and its product or category scopes.
 */
export class Coupon extends AppBaseEntity {
  @Column({ length: 80, unique: true }) code: string;
  @Column({ type: 'enum', enum: CouponType }) type: CouponType;
  @Column({ type: 'decimal', precision: 15, scale: 0 }) value: string;
  @Column({
    name: 'min_order_amount',
    type: 'decimal',
    precision: 15,
    scale: 0,
    nullable: true,
  })
  minOrderAmount: string | null;
  @Column({
    name: 'max_discount_amount',
    type: 'decimal',
    precision: 15,
    scale: 0,
    nullable: true,
  })
  maxDiscountAmount: string | null;
  @Column({ name: 'usage_limit', type: 'int', nullable: true }) usageLimit:
    number | null;
  @Column({ name: 'used_count', default: 0 }) usedCount: number;
  @Column({ name: 'per_user_limit', type: 'int', nullable: true })
  perUserLimit: number | null;
  @Column({ name: 'starts_at', type: 'datetime', precision: 6, nullable: true })
  startsAt: Date | null;
  @Column({
    name: 'expires_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  expiresAt: Date | null;
  @Column({ default: true }) active: boolean;
  @OneToMany(() => CouponProduct, (item) => item.coupon)
  couponProducts: CouponProduct[];
  @OneToMany(() => CouponCategory, (item) => item.coupon)
  couponCategories: CouponCategory[];
}
