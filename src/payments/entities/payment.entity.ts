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
import { PaymentStatus } from '../enums/payment-status.enum';
import { PaymentTransaction } from './payment-transaction.entity';

/**
 * Represents a payment attempt associated with an order.
 *
 * Stores the selected payment gateway, payment amount, current
 * payment status, gateway identifiers, and payment completion time.
 *
 * @remarks
 * A payment can have multiple gateway transactions. This allows
 * failed or repeated gateway interactions to be retained as history.
 */
@Entity('payments')
@Index(['order'])
@Index(['authority'])
@Check('`amount` > 0')
export class Payment extends AppBaseEntity {
  /**
   * Order associated with this payment attempt.
   *
   * @remarks
   * This is a required relation. Deleting an order also deletes
   * its associated payment records.
   */
  @ManyToOne(() => Order, (order) => order.payments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'order_id' })
  order!: Order;

  /**
   * Payment gateway used for this payment attempt.
   */
  @Column({ type: 'enum', enum: PaymentGateway })
  gateway!: PaymentGateway;

  /**
   * Current lifecycle status of the payment attempt.
   *
   * New payment records start with the PENDING status.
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
   * Stored as a decimal string to avoid floating-point precision
   * issues when handling monetary values.
   *
   * @remarks
   * The database check constraint requires this value to be positive.
   */
  @Column({ type: 'decimal', precision: 15, scale: 0 })
  amount!: string;

  /**
   * Authorization identifier returned by the payment gateway.
   *
   * This value is nullable because it may not be available
   * before the payment initialization request succeeds.
   */
  @Column({ type: 'varchar', length: 255, nullable: true })
  authority!: string | null;

  /**
   * Final transaction identifier returned by the gateway.
   *
   * This value is nullable until the gateway completes
   * the payment verification process.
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
   * Remains null when the payment has not been confirmed as paid.
   */
  @Column({ name: 'paid_at', type: 'datetime', nullable: true })
  paidAt!: Date | null;

  /**
   * Gateway interaction history belonging to this payment.
   *
   * Each transaction stores an individual gateway action
   * and its corresponding response.
   */
  @OneToMany(() => PaymentTransaction, (transaction) => transaction.payment)
  transactions!: PaymentTransaction[];
}
