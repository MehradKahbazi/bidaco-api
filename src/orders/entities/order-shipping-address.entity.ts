import { Column, Entity, JoinColumn, OneToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Order } from './order.entity';

/**
 * Stores the immutable delivery address snapshot for an order.
 *
 * @remarks
 * Address information is copied from the customer's selected address
 * when the order is created. Later changes to the customer's address
 * must not modify this historical delivery information.
 */
@Entity('order_shipping_addresses')
export class OrderShippingAddress extends AppBaseEntity {
  /**
   * Order associated with this delivery address.
   *
   * @remarks
   * This is the owning side of the One-to-One relation.
   * The order_id column is unique because only one shipping address
   * can be associated with an order.
   */
  @OneToOne(() => Order, (order) => order.shippingAddress, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'order_id' })
  order!: Order;

  /**
   * Recipient's full name captured at order creation.
   */
  @Column({
    name: 'receiver_name',
    type: 'varchar',
    length: 200,
  })
  receiverName!: string;

  /**
   * Recipient's contact mobile number captured for delivery.
   */
  @Column({
    type: 'varchar',
    length: 30,
  })
  mobile!: string;

  /**
   * Province name of the delivery address.
   */
  @Column({
    type: 'varchar',
    length: 100,
  })
  province!: string;

  /**
   * City name of the delivery address.
   */
  @Column({
    type: 'varchar',
    length: 100,
  })
  city!: string;

  /**
   * Postal code captured for the delivery destination.
   */
  @Column({
    name: 'postal_code',
    type: 'varchar',
    length: 30,
  })
  postalCode!: string;

  /**
   * Complete street address and additional delivery details.
   */
  @Column({
    type: 'text',
  })
  address!: string;
}
