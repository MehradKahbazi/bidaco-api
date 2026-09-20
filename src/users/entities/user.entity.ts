import { Column, Entity, Index, OneToMany, OneToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { UserRole } from '../enums/user-role.enum';
import { UserStatus } from '../enums/user-status.enum';
import { Address } from './address.entity';
import { Cart } from '../../cart/entities/cart.entity';
import { Order } from '../../orders/entities/order.entity';
import { Review } from '../../reviews/entities/review.entity';
import { BlogPost } from '../../blog/entities/blog-post.entity';
import { WishlistItem } from '../../wishlist/entities/wishlist-item.entity';
import { RecentlyViewedProduct } from '../../recently-viewed/entities/recently-viewed-product.entity';
import { AuthAccount } from '../../auth/entities/auth-account.entity';

@Entity('users')
@Index(['mobile'], { unique: true })
@Index(['email'], { unique: true })
@Index(['status'])
/**
 * Represents a registered application user and their domain relationships.
 */
export class User extends AppBaseEntity {
  @Column({
    type: 'varchar',
    length: 30,
    nullable: true,
  })
  mobile: string | null;

  @Column({
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  email: string | null;

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.CUSTOMER,
  })
  role: UserRole;

  @Column({
    type: 'enum',
    enum: UserStatus,
    default: UserStatus.ACTIVE,
  })
  status: UserStatus;

  @Column({
    name: 'first_name',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  firstName: string | null;

  @Column({
    name: 'last_name',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  lastName: string | null;

  @OneToMany(() => AuthAccount, (authAccount) => authAccount.user)
  authAccounts: AuthAccount[];

  @OneToMany(() => Address, (a) => a.user)
  addresses: Address[];

  @OneToMany(() => Order, (o) => o.user)
  orders: Order[];

  @OneToMany(() => Review, (r) => r.user)
  reviews: Review[];

  @OneToMany(() => BlogPost, (p) => p.author)
  blogPosts: BlogPost[];

  @OneToMany(() => WishlistItem, (w) => w.user)
  wishlistItems: WishlistItem[];

  @OneToMany(() => RecentlyViewedProduct, (r) => r.user)
  recentlyViewedProducts: RecentlyViewedProduct[];

  @OneToOne(() => Cart, (c) => c.user)
  cart: Cart | null;
}
