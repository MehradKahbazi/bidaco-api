import { Column, Entity, JoinColumn, OneToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Order } from './order.entity';

/**
 * Stores an immutable snapshot of the delivery address associated with an order.
 *
 * @remarks
 * The address data is copied from the customer's selected address when the
 * order is created. This ensures that subsequent changes to the customer's
 * saved addresses do not affect historical order information.
 *
 * Each order can have exactly one associated shipping address.
 */
@Entity('order_shipping_addresses')
export class OrderShippingAddress extends AppBaseEntity {
  /**
   * Order associated with this shipping address.
   *
   * @remarks
   * This is the owning side of the One-to-One relationship.
   * The `order_id` column is unique, ensuring that an order cannot have
   * multiple shipping address records.
   *
   * Deleting the associated order also deletes this record.
   */
  @OneToOne(() => Order, (order) => order.shippingAddress, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'order_id' })
  order!: Order;

  /**
   * Recipient's full name captured when the order is created.
   */
  @Column({
    name: 'receiver_name',
    type: 'varchar',
    length: 200,
  })
  receiverName!: string;

  /**
   * Recipient's mobile number captured for delivery.
   */
  @Column({
    type: 'varchar',
    length: 30,
  })
  mobile!: string;

  /**
   * Province name of the delivery destination.
   */
  @Column({
    type: 'varchar',
    length: 100,
  })
  province!: string;

  /**
   * City name of the delivery destination.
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
   * Complete street address and additional delivery instructions.
   */
  @Column({
    type: 'text',
  })
  address!: string;
}
