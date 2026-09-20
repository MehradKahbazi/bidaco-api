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
@Entity('payments')
@Index(['order'])
@Index(['authority'])
@Check('`amount` > 0')
/**
 * Represents a payment attempt and its gateway transaction history for an order.
 */
export class Payment extends AppBaseEntity {
  @ManyToOne(() => Order, (order) => order.payments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: Order;
  @Column({ type: 'enum', enum: PaymentGateway }) gateway: PaymentGateway;
  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;
  @Column({ type: 'decimal', precision: 15, scale: 0 }) amount: string;
  @Column({ type: 'varchar', length: 255, nullable: true }) authority:
    string | null;
  @Column({
    name: 'transaction_id',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  transactionId: string | null;
  @Column({ name: 'paid_at', type: 'datetime', nullable: true })
  paidAt: Date | null;
  @OneToMany(() => PaymentTransaction, (transaction) => transaction.payment)
  transactions: PaymentTransaction[];
}
