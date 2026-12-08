import { Check, Column, Entity, OneToMany } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { OrderShipment } from './order-shipment.entity';

/**
 * Represents a shipping method available to customers during checkout.
 *
 * @remarks
 * Shipping methods can be activated or deactivated by administrators.
 * Their configured prices are stored as decimal values to preserve
 * monetary precision.
 */
@Entity('shipping_methods')
@Check('CHK_shipping_methods_price_non_negative', '`price` >= 0')
export class ShippingMethod extends AppBaseEntity {
  /**
   * Display name of the shipping method.
   *
   * @example
   * Standard delivery
   */
  @Column({
    length: 150,
  })
  name: string;

  /**
   * Configured shipping price.
   *
   * @remarks
   * Stored as a decimal string to avoid floating-point precision issues.
   * The backend must use this database value when calculating checkout
   * shipping costs.
   *
   * @example
   * "150000"
   */
  @Column({
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  price: string;

  /**
   * Determines whether customers can select this shipping method.
   *
   * Defaults to true for newly created shipping methods.
   */
  @Column({
    default: true,
  })
  active: boolean;

  /**
   * Order shipments that use this shipping method.
   *
   * A shipping method can be associated with multiple order shipments.
   */
  @OneToMany(() => OrderShipment, (shipment) => shipment.shippingMethod)
  shipments: OrderShipment[];
}
