import { Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { User } from '../../users/entities/user.entity';
import { Product } from '../../products/entities/product.entity';
@Entity('recently_viewed_products')
@Unique(['user', 'product'])
@Index(['user', 'createdAt'])
/**
 * Records a product viewed by a user for recent-history retrieval.
 */
export class RecentlyViewedProduct extends AppBaseEntity {
  @ManyToOne(() => User, (user) => user.recentlyViewedProducts, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user: User;
  @ManyToOne(() => Product, (product) => product.recentlyViewedProducts, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;
}
