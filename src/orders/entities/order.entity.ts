import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
} from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { User } from '../../users/entities/user.entity';
import { OrderStatus } from '../enums/order-status.enum';
import { OrderItem } from './order-item.entity';
import { OrderShippingAddress } from './order-shipping-address.entity';
import { Payment } from '../../payments/entities/payment.entity';
import { OrderShipment } from '../../shipping/entities/order-shipment.entity';
@Entity('orders')
@Index(['orderNumber'], { unique: true })
@Index(['user', 'createdAt'])
@Index(['status', 'createdAt'])
@Check('`subtotal` >= 0')
@Check('`shipping_amount` >= 0')
@Check('`discount_amount` >= 0')
@Check('`total_amount` >= 0')
@Check('`discount_amount` <= (`subtotal` + `shipping_amount`)')
@Check('`total_amount` = (`subtotal` + `shipping_amount` - `discount_amount`)')
/**
 * Represents a customer's order, totals, fulfillment state, and related
 * payment and shipment records.
 */
export class Order extends AppBaseEntity {
  @ManyToOne(() => User, (user) => user.orders, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user: User;
  @Column({ name: 'order_number', length: 80, unique: true })
  orderNumber: string;
  @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.PENDING })
  status: OrderStatus;
  @Column({ type: 'decimal', precision: 15, scale: 0 }) subtotal: string;
  @Column({ name: 'shipping_amount', type: 'decimal', precision: 15, scale: 0 })
  shippingAmount: string;
  @Column({ name: 'discount_amount', type: 'decimal', precision: 15, scale: 0 })
  discountAmount: string;
  @Column({ name: 'total_amount', type: 'decimal', precision: 15, scale: 0 })
  totalAmount: string;
  @Column({ type: 'text', nullable: true }) note: string | null;
  @Column({
    name: 'confirmed_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  confirmedAt: Date | null;
  @Column({
    name: 'shipped_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  shippedAt: Date | null;
  @Column({
    name: 'delivered_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  deliveredAt: Date | null;
  @Column({
    name: 'canceled_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  canceledAt: Date | null;
  @OneToMany(() => OrderItem, (item) => item.order) items: OrderItem[];
  @OneToOne(() => OrderShippingAddress, (address) => address.order)
  shippingAddress: OrderShippingAddress;
  @OneToMany(() => Payment, (payment) => payment.order) payments: Payment[];
  @OneToMany(() => OrderShipment, (shipment) => shipment.order)
  shipments: OrderShipment[];
}
