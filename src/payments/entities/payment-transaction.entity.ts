import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Payment } from './payment.entity';
@Entity('payment_transactions')
@Index(['payment', 'createdAt'])
@Index(['gatewayReference'])
/**
 * Records a gateway interaction belonging to a payment attempt.
 */
export class PaymentTransaction extends AppBaseEntity {
  @ManyToOne(() => Payment, (payment) => payment.transactions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'payment_id' })
  payment: Payment;
  @Column({ length: 80 }) action: string;
  @Column({
    name: 'gateway_reference',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  gatewayReference: string | null;
  @Column({ type: 'varchar', length: 50, nullable: true }) status:
    string | null;
  @Column({ type: 'json', nullable: true }) response: Record<
    string,
    unknown
  > | null;
}
