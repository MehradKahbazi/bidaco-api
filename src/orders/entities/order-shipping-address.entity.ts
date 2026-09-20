import { Column, Entity, JoinColumn, OneToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Order } from './order.entity';
@Entity('order_shipping_addresses')
/**
 * Stores the delivery address snapshot attached to an order.
 */
export class OrderShippingAddress extends AppBaseEntity {
  @OneToOne(() => Order, (order) => order.shippingAddress, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'order_id' })
  order: Order;
  @Column({ name: 'receiver_name', length: 200 }) receiverName: string;
  @Column({ length: 30 }) mobile: string;
  @Column({ length: 100 }) province: string;
  @Column({ length: 100 }) city: string;
  @Column({ name: 'postal_code', length: 30 }) postalCode: string;
  @Column({ type: 'text' }) address: string;
}
