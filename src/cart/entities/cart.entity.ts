import { Entity, Index, JoinColumn, OneToMany, OneToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { User } from '../../users/entities/user.entity';
import { CartItem } from './cart-item.entity';

/**
 * Represents the shopping cart associated with a user.
 *
 * The cart stores the product variants selected by the customer
 * before the order creation process.
 *
 * @remarks
 * The unique index on the user relation ensures that each user
 * can have only one cart.
 */
@Entity('carts')
@Index(['user'], { unique: true })
export class Cart extends AppBaseEntity {
  /**
   * User who owns this cart.
   *
   * Deleting the user also deletes the associated cart.
   */
  @OneToOne(() => User, (user) => user.cart, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  /**
   * Product variant entries currently stored in this cart.
   *
   * Items are managed through their owning CartItem relation.
   */
  @OneToMany(() => CartItem, (item) => item.cart)
  items!: CartItem[];
}
