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
import { User } from '../../users/entities/user.entity';
import { CouponUsageStatus } from '../enums/coupon-usage-status.enum';

/**
 * Represents one customer's coupon usage associated with an order.
 *
 * @remarks
 * A usage is reserved when an order is created, consumed when the order
 * is confirmed, and released when a pending order is canceled.
 */
@Entity('coupon_usages')
@Index('UQ_coupon_usages_coupon_order', ['couponId', 'orderId'], {
  unique: true,
})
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

  /** Identifier of the order using this coupon. */
  @Column({ name: 'order_id', type: 'int' })
  orderId: number;

  /** Order associated with this usage. */
  @ManyToOne(() => Order, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  /** Identifier of the customer using the coupon. */
  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  /** Customer associated with this usage. */
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  /** Discount amount reserved for this order. */
  @Column({
    name: 'discount_amount',
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  discountAmount: string;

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
