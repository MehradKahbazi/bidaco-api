import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { User } from './user.entity';

/**
 * Represents a saved delivery address belonging to a user.
 *
 * @remarks
 * A user can have multiple saved delivery addresses.
 * The `isDefault` property identifies the user's preferred address.
 *
 * Address information is copied into an order's shipping address snapshot
 * when an order is created. This preserves historical delivery information
 * even if the original address is modified or deleted later.
 */
@Entity('addresses')
@Index(['user'])
@Index(['user', 'isDefault'])
export class Address extends AppBaseEntity {
  /**
   * User who owns this address.
   *
   * @remarks
   * Deleting the user also deletes their saved addresses.
   */
  @ManyToOne(() => User, (user) => user.addresses, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'user_id',
  })
  user: User;

  /**
   * Optional user-defined title for identifying the address.
   *
   * @example
   * خانه
   *
   * @example
   * محل کار
   */
  @Column({
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  title: string | null;

  /**
   * Full name of the person receiving the delivery.
   */
  @Column({
    name: 'receiver_name',
    length: 200,
  })
  receiverName: string;

  /**
   * Contact mobile number of the recipient.
   */
  @Column({
    length: 30,
  })
  mobile: string;

  /**
   * Province where the delivery address is located.
   */
  @Column({
    length: 100,
  })
  province: string;

  /**
   * City where the delivery address is located.
   */
  @Column({
    length: 100,
  })
  city: string;

  /**
   * Postal code of the delivery address.
   */
  @Column({
    name: 'postal_code',
    length: 30,
  })
  postalCode: string;

  /**
   * Full street address and additional delivery details.
   */
  @Column({
    type: 'text',
  })
  address: string;

  /**
   * Indicates whether this is the user's default delivery address.
   *
   * @remarks
   * The current entity does not enforce that only one address
   * per user can be marked as default.
   */
  @Column({
    name: 'is_default',
    default: false,
  })
  isDefault: boolean;
}
