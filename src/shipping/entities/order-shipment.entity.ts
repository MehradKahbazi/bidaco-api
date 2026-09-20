import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Order } from '../../orders/entities/order.entity';
import { ShipmentStatus } from '../enums/shipment-status.enum';
import { ShippingMethod } from './shipping-method.entity';
@Entity('order_shipments')
@Index(['order'])
/**
 * Represents the shipment fulfillment record associated with an order.
 */
export class OrderShipment extends AppBaseEntity {
  @ManyToOne(() => Order, (order) => order.shipments, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'order_id' })
  order: Order;
  @ManyToOne(() => ShippingMethod, (method) => method.shipments, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'shipping_method_id' })
  shippingMethod: ShippingMethod;
  @Column({
    type: 'enum',
    enum: ShipmentStatus,
    default: ShipmentStatus.PENDING,
  })
  status: ShipmentStatus;
  @Column({
    name: 'tracking_number',
    type: 'varchar',
    length: 150,
    nullable: true,
  })
  trackingNumber: string | null;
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
}
