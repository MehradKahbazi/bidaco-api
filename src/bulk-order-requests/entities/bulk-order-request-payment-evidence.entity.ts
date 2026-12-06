import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Media } from '../../media/entities/media.entity';
import { User } from '../../users/entities/user.entity';

import { PaymentEvidenceSource } from '../enums/payment-evidence-source.enum';
import { PaymentEvidenceStatus } from '../enums/payment-evidence-status.enum';
import { BulkOrderRequest } from './bulk-order-request.entity';

/**
 * Represents one payment proof submitted for a bulk order request.
 *
 * A payment proof may contain a tracking number, a receipt image,
 * or both. Each proof is reviewed independently.
 */
@Entity('bulk_order_request_payment_evidences')
@Index('IDX_bulk_order_request_payment_evidences_request_created_at', [
  'request',
  'createdAt',
])
@Index('IDX_bulk_order_request_payment_evidences_status_created_at', [
  'status',
  'createdAt',
])
@Check(
  'CHK_bulk_order_request_payment_evidences_has_proof',
  "NULLIF(TRIM(`tracking_number`), '') IS NOT NULL OR `receipt_media_id` IS NOT NULL",
)
export class BulkOrderRequestPaymentEvidence extends AppBaseEntity {
  /**
   * Identifies who submitted this payment proof.
   */
  @Column({
    type: 'enum',
    enum: PaymentEvidenceSource,
  })
  source: PaymentEvidenceSource;

  /**
   * Optional bank payment tracking number.
   */
  @Column({
    name: 'tracking_number',
    type: 'varchar',
    length: 150,
    nullable: true,
  })
  trackingNumber: string | null;

  /**
   * Optional receipt image media identifier.
   */
  @Column({
    name: 'receipt_media_id',
    type: 'int',
    nullable: true,
  })
  receiptMediaId: number | null;

  /**
   * Optional description provided with the payment proof.
   */
  @Column({
    type: 'text',
    nullable: true,
  })
  description: string | null;

  /**
   * Review status of this individual payment proof.
   */
  @Column({
    type: 'enum',
    enum: PaymentEvidenceStatus,
    default: PaymentEvidenceStatus.PENDING,
  })
  status: PaymentEvidenceStatus;

  /**
   * Date when an administrator reviewed this payment proof.
   */
  @Column({
    name: 'reviewed_at',
    type: 'datetime',
    nullable: true,
  })
  reviewedAt: Date | null;

  /**
   * Optional review note written by an administrator.
   */
  @Column({
    name: 'review_note',
    type: 'text',
    nullable: true,
  })
  reviewNote: string | null;

  /**
   * Bulk request associated with this payment proof.
   */
  @ManyToOne(() => BulkOrderRequest, (request) => request.paymentEvidences, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'request_id',
    foreignKeyConstraintName: 'FK_bulk_order_request_payment_evidences_request',
  })
  request: BulkOrderRequest;

  /**
   * User who submitted this payment proof.
   *
   * This can be the customer or an administrator.
   */
  @ManyToOne(() => User, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'submitted_by_user_id',
    foreignKeyConstraintName:
      'FK_bulk_order_request_payment_evidences_submitter',
  })
  submittedBy: User;

  /**
   * Receipt image stored in the existing Media system.
   *
   * The media record must not be deleted while referenced here.
   */
  @ManyToOne(() => Media, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'receipt_media_id',
    foreignKeyConstraintName: 'FK_bulk_order_request_payment_evidences_media',
  })
  receiptMedia: Media | null;

  /**
   * Administrator who reviewed this payment proof.
   */
  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({
    name: 'reviewed_by_user_id',
    foreignKeyConstraintName:
      'FK_bulk_order_request_payment_evidences_reviewer',
  })
  reviewedBy: User | null;
}
