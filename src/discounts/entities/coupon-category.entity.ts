import { Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Category } from '../../categories/entities/category.entity';
import { Coupon } from './coupon.entity';

@Entity('coupon_categories')
/**
 * Links a coupon to a category whose products are eligible for the discount.
 */
export class CouponCategory {
  @PrimaryColumn({ name: 'coupon_id' }) couponId: number;
  @PrimaryColumn({ name: 'category_id' }) categoryId: number;
  @ManyToOne(() => Coupon, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'coupon_id' })
  coupon: Coupon;
  @ManyToOne(() => Category, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'category_id' })
  category: Category;
}
