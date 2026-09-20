import { Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Product } from '../../products/entities/product.entity';
import { Coupon } from './coupon.entity';

@Entity('coupon_products')
/**
 * Links a coupon to a product eligible for the discount.
 */
export class CouponProduct {
  @PrimaryColumn({ name: 'coupon_id' }) couponId: number;
  @PrimaryColumn({ name: 'product_id' }) productId: number;
  @ManyToOne(() => Coupon, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'coupon_id' })
  coupon: Coupon;
  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product: Product;
}
