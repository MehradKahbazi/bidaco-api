import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { User } from '../../users/entities/user.entity';
import { Address } from '../../users/entities/address.entity';
import { ShippingMethod } from '../../shipping/entities/shipping-method.entity';
import { Coupon } from '../../discounts/entities/coupon.entity';

import { BulkOrderRequestStatus } from '../enums/bulk-order-request-status.enum';
import { BulkOrderRequestItem } from './bulk-order-request-item.entity';
import { BulkOrderRequestPaymentEvidence } from './bulk-order-request-payment-evidence.entity';

/**
 * Immutable delivery information captured when a bulk request is created.
 */
export interface BulkOrderRequestDeliverySnapshot {
  address: {
    id: number;
    title: string | null;
    receiverName: string;
    mobile: string;
    province: string;
    city: string;
    postalCode: string;
    address: string;
  };
  shippingMethod: {
    id: number;
    name: string;
    price: string;
  };
}

/**
 * Represents a customer's request to purchase products in bulk.
 *
 * Bulk order requests are handled separately from regular online orders.
 * Their payment is completed outside the website.
 */
@Entity('bulk_order_requests')
@Index('UQ_bulk_order_requests_request_number', ['requestNumber'], {
  unique: true,
})
@Index(
  'UQ_bulk_order_requests_customer_idempotency_key',
  ['customer', 'idempotencyKey'],
  { unique: true },
)
@Index('IDX_bulk_order_requests_customer_created_at', ['customer', 'createdAt'])
@Index('IDX_bulk_order_requests_status_created_at', ['status', 'createdAt'])
@Check('CHK_bulk_order_requests_subtotal_non_negative', '`subtotal` >= 0')
@Check(
  'CHK_bulk_order_requests_discount_amount_non_negative',
  '`discount_amount` >= 0',
)
export class BulkOrderRequest extends AppBaseEntity {
  /**
   * Unique human-readable request number.
   */
  @Column({
    name: 'request_number',
    type: 'varchar',
    length: 80,
  })
  requestNumber: string;

  /**
   * Client-generated key that uniquely identifies this checkout attempt.
   *
   * Nullable only for requests created before checkout idempotency was added.
   */
  @Column({
    name: 'idempotency_key',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  idempotencyKey: string | null;

  /**
   * SHA-256 fingerprint of the submitted checkout payload.
   */
  @Column({
    name: 'idempotency_payload_hash',
    type: 'char',
    length: 64,
    nullable: true,
  })
  idempotencyPayloadHash: string | null;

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
   * Total amount of all requested items before discount.
   */
  @Column({
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  subtotal: string;

  /**
   * Identifier of the coupon applied to this bulk request.
   */
  @Column({
    name: 'coupon_id',
    type: 'int',
    nullable: true,
  })
  couponId: number | null;

  /**
   * Coupon associated with this bulk request.
   */
  @ManyToOne(() => Coupon, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'coupon_id',
    foreignKeyConstraintName: 'FK_bulk_order_requests_coupon',
  })
  coupon: Coupon | null;

  /**
   * Coupon code snapshot preserved for this bulk request.
   */
  @Column({
    name: 'coupon_code',
    type: 'varchar',
    length: 80,
    nullable: true,
  })
  couponCode: string | null;

  /**
   * Discount amount allocated to this bulk request.
   *
   * The subtotal remains the original goods amount before discount.
   */
  @Column({
    name: 'discount_amount',
    type: 'decimal',
    precision: 15,
    scale: 0,
    default: 0,
  })
  discountAmount: string;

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
   * Shipment tracking number assigned to the bulk request.
   */
  @Column({
    name: 'tracking_number',
    type: 'varchar',
    length: 150,
    nullable: true,
  })
  trackingNumber: string | null;

  /**
   * Date and time when the bulk request was shipped.
   */
  @Column({
    name: 'shipped_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  shippedAt: Date | null;

  /**
   * Date and time when the bulk request was delivered.
   */
  @Column({
    name: 'delivered_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  deliveredAt: Date | null;

  /**
   * Administrator who registered the shipment.
   */
  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({
    name: 'shipped_by',
    foreignKeyConstraintName: 'FK_bulk_order_requests_shipped_by',
  })
  shippedBy: User | null;

  /**
   * Administrator who confirmed the delivery.
   */
  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({
    name: 'delivered_by',
    foreignKeyConstraintName: 'FK_bulk_order_requests_delivered_by',
  })
  deliveredBy: User | null;

  /**
   * Customer who created the request.
   */
  @ManyToOne(() => User, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'customer_id',
    foreignKeyConstraintName: 'FK_bulk_order_requests_customer',
  })
  customer: User;

  /**
   * Identifier of the saved customer address selected during checkout.
   */
  @Column({
    name: 'address_id',
    type: 'int',
    nullable: true,
  })
  addressId: number | null;

  /**
   * Saved customer address selected for delivery.
   */
  @ManyToOne(() => Address, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'address_id',
    foreignKeyConstraintName: 'FK_bulk_order_requests_address',
  })
  address: Address | null;

  /**
   * Identifier of the shipping method selected during checkout.
   */
  @Column({
    name: 'shipping_method_id',
    type: 'int',
    nullable: true,
  })
  shippingMethodId: number | null;

  /**
   * Immutable copy of the selected delivery address and shipping method.
   */
  @Column({
    name: 'delivery_snapshot',
    type: 'json',
    nullable: true,
  })
  deliverySnapshot: BulkOrderRequestDeliverySnapshot | null;

  /**
   * Shipping method selected for this bulk request.
   */
  @ManyToOne(() => ShippingMethod, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'shipping_method_id',
    foreignKeyConstraintName: 'FK_bulk_order_requests_shipping_method',
  })
  shippingMethod: ShippingMethod | null;

  /**
   * Administrator who last reviewed the request.
   */
  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({
    name: 'reviewed_by',
    foreignKeyConstraintName: 'FK_bulk_order_requests_reviewer',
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
