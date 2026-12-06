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
import { Order } from '../../orders/entities/order.entity';
import { PaymentGateway } from '../enums/payment-gateway.enum';
import { PaymentMethod } from '../enums/payment-method.enum';
import { PaymentStatus } from '../enums/payment-status.enum';
import { PaymentTransaction } from './payment-transaction.entity';

/**
 * Represents a payment attempt associated with an order.
 *
 * Stores the payment method, optional gateway provider, amount,
 * lifecycle status, transaction identifiers, and payment completion time.
 *
 * A payment can have multiple transaction records. These records
 * preserve the history of gateway interactions and administrative actions.
 *
 * Financial records are protected from hard deletion through RESTRICT
 * relations. Soft deletion remains available through AppBaseEntity.
 *
 * @class Payment
 */
@Entity('payments')
@Index(['order'])
@Index(['authority'])
@Index('UQ_payments_gateway_authority', ['gateway', 'authority'], {
  unique: true,
})
@Index('UQ_payments_gateway_transaction_id', ['gateway', 'transactionId'], {
  unique: true,
})
@Check('CHK_payments_amount_positive', '`amount` > 0')
@Check(
  'CHK_payments_method_gateway_consistency',
  "(`payment_method` = 'MANUAL' AND `gateway` IS NULL) OR (`payment_method` = 'GATEWAY' AND `gateway` IS NOT NULL)",
)
export class Payment extends AppBaseEntity {
  /**
   * Order associated with this payment attempt.
   *
   * Hard deletion of an order is blocked while payment records exist.
   */
  @ManyToOne(() => Order, (order) => order.payments, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'order_id' })
  order!: Order;

  /**
   * Method used to process this payment.
   */
  @Column({
    name: 'payment_method',
    type: 'enum',
    enum: PaymentMethod,
    default: PaymentMethod.GATEWAY,
  })
  paymentMethod!: PaymentMethod;

  /**
   * Gateway provider used for this payment.
   *
   * Remains null for manually recorded payments.
   */
  @Column({
    type: 'enum',
    enum: PaymentGateway,
    nullable: true,
  })
  gateway!: PaymentGateway | null;

  /**
   * Current lifecycle status of the payment attempt.
   */
  @Column({
    type: 'enum',
    enum: PaymentStatus,
    default: PaymentStatus.PENDING,
  })
  status!: PaymentStatus;

  /**
   * Amount requested for this payment attempt.
   *
   * Stored as a decimal string to avoid floating-point precision issues.
   */
  @Column({
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  amount!: string;

  /**
   * Authorization identifier returned by a payment gateway.
   */
  @Column({
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  authority!: string | null;

  /**
   * Final transaction identifier returned by a payment gateway.
   */
  @Column({
    name: 'transaction_id',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  transactionId!: string | null;

  /**
   * Date and time when the payment was successfully completed.
   *
   * Remains populated after a refund to preserve the original
   * successful payment timestamp.
   */
  @Column({
    name: 'paid_at',
    type: 'datetime',
    nullable: true,
  })
  paidAt!: Date | null;

  /**
   * Transaction and review history belonging to this payment.
   */
  @OneToMany(() => PaymentTransaction, (transaction) => transaction.payment)
  transactions!: PaymentTransaction[];
}
