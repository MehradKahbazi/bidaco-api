import { Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { User } from '../../users/entities/user.entity';
import { Product } from '../../catalog/products/entities/product.entity';
@Entity('wishlist_items')
@Unique(['user', 'product'])
export class WishlistItem extends AppBaseEntity {
  @ManyToOne(() => User, (user) => user.wishlistItems, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
  @ManyToOne(() => Product, (product) => product.wishlistItems, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;
}
