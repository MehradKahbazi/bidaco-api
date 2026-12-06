import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Payment } from './payment.entity';

/**
 * Stores an individual payment lifecycle event.
 *
 * Records payment initialization, verification, gateway responses,
 * and administrative actions as an auditable history.
 *
 * Payment transaction records are protected from hard deletion
 * while their parent payment exists.
 *
 * @class PaymentTransaction
 */
@Entity('payment_transactions')
@Index(['payment', 'createdAt'])
@Index(['gatewayReference'])
@Index(['performedByUserId'])
export class PaymentTransaction extends AppBaseEntity {
  /**
   * Payment attempt associated with this event.
   *
   * Hard deletion of a payment is blocked while transaction history exists.
   */
  @ManyToOne(() => Payment, (payment) => payment.transactions, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'payment_id' })
  payment!: Payment;

  /**
   * Type of action performed.
   *
   * Examples include INITIALIZE, VERIFY, PAYMENT_SUCCEEDED,
   * PAYMENT_FAILED, and REFUND.
   */
  @Column({
    length: 80,
  })
  action!: string;

  /**
   * Reference identifier returned or used by a payment gateway.
   */
  @Column({
    name: 'gateway_reference',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  gatewayReference!: string | null;

  /**
   * Status associated with this individual event.
   */
  @Column({
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  status!: string | null;

  /**
   * Additional event information or gateway response.
   *
   * Sensitive gateway credentials, secrets, and authentication tokens
   * must never be stored in this field.
   */
  @Column({
    type: 'json',
    nullable: true,
  })
  response!: Record<string, unknown> | null;

  /**
   * Identifier of the user who performed this event.
   *
   * Null is used for system-generated events. This scalar identifier is
   * retained as audit metadata and does not create a user foreign key.
   */
  @Column({
    name: 'performed_by_user_id',
    type: 'int',
    nullable: true,
  })
  performedByUserId!: number | null;

  /**
   * Optional administrative note associated with this event.
   *
   * This field is internal and must not be exposed in customer responses.
   */
  @Column({
    type: 'text',
    nullable: true,
  })
  note!: string | null;
}
