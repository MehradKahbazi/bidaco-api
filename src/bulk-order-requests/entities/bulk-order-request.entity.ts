import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { User } from '../../users/entities/user.entity';

import { BulkOrderRequestStatus } from '../enums/bulk-order-request-status.enum';
import { BulkOrderRequestItem } from './bulk-order-request-item.entity';
import { BulkOrderRequestPaymentEvidence } from './bulk-order-request-payment-evidence.entity';

/**
 * Represents a customer's request to purchase products in bulk.
 *
 * Bulk order requests are handled separately from regular online orders.
 * Their payment is completed outside the website.
 */
@Entity('bulk_order_requests')
@Check('CHK_bulk_order_requests_subtotal_non_negative', '`subtotal` >= 0')
export class BulkOrderRequest extends AppBaseEntity {
  /**
   * Unique human-readable request number.
   */
  @Column({
    name: 'request_number',
    type: 'varchar',
    length: 80,
    unique: true,
  })
  requestNumber: string;

  /**
   * Current lifecycle status of the bulk request.
   */
  @Column({
    type: 'enum',
    enum: BulkOrderRequestStatus,
    default: BulkOrderRequestStatus.AWAITING_PAYMENT,
  })
  status: BulkOrderRequestStatus;

  /**
   * Total amount of all requested items.
   */
  @Column({
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  subtotal: string;

  /**
   * Optional note submitted by the customer.
   */
  @Column({
    name: 'customer_note',
    type: 'text',
    nullable: true,
  })
  customerNote: string | null;

  /**
   * Internal note visible only to administrators.
   */
  @Column({
    name: 'admin_note',
    type: 'text',
    nullable: true,
  })
  adminNote: string | null;

  /**
   * Reason provided when the request is rejected.
   */
  @Column({
    name: 'rejection_reason',
    type: 'text',
    nullable: true,
  })
  rejectionReason: string | null;

  /**
   * Date when an administrator reviewed the request.
   */
  @Column({
    name: 'reviewed_at',
    type: 'datetime',
    nullable: true,
  })
  reviewedAt: Date | null;

  /**
   * Customer who created the request.
   */
  @ManyToOne(() => User, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'customer_id',
  })
  customer: User;

  /**
   * Administrator who last reviewed the request.
   */
  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({
    name: 'reviewed_by',
  })
  reviewedBy: User | null;

  /**
   * Products included in this bulk request.
   */
  @OneToMany(() => BulkOrderRequestItem, (item) => item.request)
  items: BulkOrderRequestItem[];

  /**
   * Payment proofs submitted by the customer or an administrator.
   */
  @OneToMany(
    () => BulkOrderRequestPaymentEvidence,
    (evidence) => evidence.request,
  )
  paymentEvidences: BulkOrderRequestPaymentEvidence[];
}
