import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Payment } from './payment.entity';

/**
 * Stores an individual interaction with a payment gateway.
 *
 * A payment can have multiple transactions, allowing the application
 * to retain the history of gateway requests and their responses.
 *
 * @remarks
 * Each transaction belongs to one payment and is deleted when its
 * associated payment is deleted.
 */
@Entity('payment_transactions')
@Index(['payment', 'createdAt'])
@Index(['gatewayReference'])
export class PaymentTransaction extends AppBaseEntity {
  /**
   * Payment attempt associated with this gateway interaction.
   *
   * @remarks
   * This is a required relation. Deleting the payment also deletes
   * its associated transaction records.
   */
  @ManyToOne(() => Payment, (payment) => payment.transactions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'payment_id' })
  payment!: Payment;

  /**
   * Type of gateway action performed.
   *
   * Examples may include payment initialization, verification,
   * or refund requests.
   */
  @Column({ length: 80 })
  action!: string;

  /**
   * Reference identifier returned or used by the payment gateway.
   *
   * This value can be null when the gateway has not returned
   * a reference identifier.
   */
  @Column({
    name: 'gateway_reference',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  gatewayReference!: string | null;

  /**
   * Status reported by the payment gateway for this interaction.
   *
   * The value is stored as a string to support gateway-specific
   * response statuses.
   */
  @Column({ type: 'varchar', length: 50, nullable: true })
  status!: string | null;

  /**
   * Raw response payload returned by the payment gateway.
   *
   * This field is useful for troubleshooting and auditing gateway
   * interactions. It may be null when no response is available.
   */
  @Column({ type: 'json', nullable: true })
  response!: Record<string, unknown> | null;
}
