import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Payment } from './payment.entity';

/**
 * Stores an individual payment lifecycle event.
 *
 * Records manual payment creation and review actions as well as future
 * payment gateway interactions.
 */
@Entity('payment_transactions')
@Index(['payment', 'createdAt'])
@Index(['gatewayReference'])
@Index(['performedByUserId'])
export class PaymentTransaction extends AppBaseEntity {
  /**
   * Payment attempt associated with this event.
   */
  @ManyToOne(() => Payment, (payment) => payment.transactions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'payment_id' })
  payment!: Payment;

  /**
   * Type of action performed.
   *
   * Examples include MANUAL_CREATED, MANUAL_APPROVED,
   * MANUAL_REJECTED, INITIALIZE, and VERIFY.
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
   */
  @Column({
    type: 'text',
    nullable: true,
  })
  note!: string | null;
}
