import { Entity, Index, JoinColumn, OneToMany, OneToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { User } from '../../users/entities/user.entity';
import { CartItem } from './cart-item.entity';
@Entity('carts')
@Index(['user'], { unique: true })
/**
 * Represents the single active cart associated with a user.
 */
export class Cart extends AppBaseEntity {
  @OneToOne(() => User, (user) => user.cart, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
  @OneToMany(() => CartItem, (item) => item.cart) items: CartItem[];
}
