import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { Coupon } from './coupon.entity';
import { Order } from '../../orders/entities/order.entity';
import { BulkOrderRequest } from '../../bulk-order-requests/entities/bulk-order-request.entity';
import { User } from '../../users/entities/user.entity';
import { CouponUsageStatus } from '../enums/coupon-usage-status.enum';

/**
 * Represents one customer's coupon usage for a complete checkout.
 *
 * @remarks
 * A checkout can create an online order, a bulk order request, or both.
 * This entity stores their shared coupon usage in a single record.
 *
 * The legacy discountAmount field stores the sum of the retail and
 * bulk discount portions.
 */
@Entity('coupon_usages')
@Index('UQ_coupon_usages_coupon_order', ['couponId', 'orderId'], {
  unique: true,
})
@Index(
  'UQ_coupon_usages_coupon_user_checkout',
  ['couponId', 'userId', 'checkoutIdempotencyKey'],
  {
    unique: true,
  },
)
@Index('IDX_coupon_usages_coupon_status', ['couponId', 'status'])
@Index('IDX_coupon_usages_user_status', ['userId', 'status'])
export class CouponUsage {
  /** Unique usage record identifier. */
  @PrimaryGeneratedColumn()
  id: number;

  /** Identifier of the associated coupon. */
  @Column({ name: 'coupon_id', type: 'int' })
  couponId: number;

  /** Coupon associated with this usage. */
  @ManyToOne(() => Coupon, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'coupon_id' })
  coupon: Coupon;

  /**
   * Identifier of the online order associated with this checkout.
   *
   * Null when the checkout contains only bulk purchases.
   */
  @Column({ name: 'order_id', type: 'int', nullable: true })
  orderId: number | null;

  /** Online order associated with this usage, when applicable. */
  @ManyToOne(() => Order, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'order_id' })
  order: Order | null;

  /**
   * Identifier of the bulk request associated with this checkout.
   *
   * Null when the checkout contains only retail purchases.
   */
  @Column({
    name: 'bulk_order_request_id',
    type: 'int',
    nullable: true,
  })
  bulkOrderRequestId: number | null;

  /** Bulk request associated with this usage, when applicable. */
  @ManyToOne(() => BulkOrderRequest, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'bulk_order_request_id' })
  bulkOrderRequest: BulkOrderRequest | null;

  /** Identifier of the customer using the coupon. */
  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  /** Customer associated with this usage. */
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  /**
   * Shared client-generated identifier for the complete checkout.
   *
   * The same value must be sent when creating the online order and
   * the bulk request so both operations resolve to one coupon usage.
   *
   * Nullable for historical usage records.
   */
  @Column({
    name: 'checkout_idempotency_key',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  checkoutIdempotencyKey: string | null;

  /**
   * Total discount amount reserved for this checkout.
   *
   * Must equal retailDiscountAmount plus bulkDiscountAmount.
   */
  @Column({
    name: 'discount_amount',
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  discountAmount: string;

  /** Discount amount allocated to eligible retail items. */
  @Column({
    name: 'retail_discount_amount',
    type: 'decimal',
    precision: 15,
    scale: 0,
    default: 0,
  })
  retailDiscountAmount: string;

  /** Discount amount allocated to eligible bulk items. */
  @Column({
    name: 'bulk_discount_amount',
    type: 'decimal',
    precision: 15,
    scale: 0,
    default: 0,
  })
  bulkDiscountAmount: string;

  /** Current state of this coupon usage. */
  @Column({
    type: 'enum',
    enum: CouponUsageStatus,
    default: CouponUsageStatus.RESERVED,
  })
  status: CouponUsageStatus;

  /** Date when the usage record was created. */
  @CreateDateColumn({
    name: 'created_at',
    type: 'datetime',
  })
  createdAt: Date;

  /** Date when the usage record was last updated. */
  @UpdateDateColumn({
    name: 'updated_at',
    type: 'datetime',
  })
  updatedAt: Date;
}
