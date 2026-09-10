import { Column, Entity, OneToMany } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { OrderShipment } from './order-shipment.entity';
@Entity('shipping_methods')
export class ShippingMethod extends AppBaseEntity {
  @Column({ length: 150 }) name: string;
  @Column({ type: 'decimal', precision: 15, scale: 0 }) price: string;
  @Column({ default: true }) active: boolean;
  @OneToMany(() => OrderShipment, (shipment) => shipment.shippingMethod)
  shipments: OrderShipment[];
}
