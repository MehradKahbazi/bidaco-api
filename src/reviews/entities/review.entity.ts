import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  Unique,
} from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { User } from '../../users/entities/user.entity';
import { Product } from '../../products/entities/product.entity';
import { ReviewStatus } from '../enums/review-status.enum';
@Entity('reviews')
@Unique(['user', 'product'])
@Index(['product', 'status'])
@Check('`rating` BETWEEN 1 AND 5')
/**
 * Represents a user's rating and review of a product.
 */
export class Review extends AppBaseEntity {
  @ManyToOne(() => User, (user) => user.reviews, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user: User;
  @ManyToOne(() => Product, (product) => product.reviews, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;
  @Column() rating: number;
  @Column({ type: 'varchar', length: 250, nullable: true }) title:
    string | null;
  @Column({ type: 'text', nullable: true }) comment: string | null;
  @Column({ type: 'enum', enum: ReviewStatus, default: ReviewStatus.PENDING })
  status: ReviewStatus;
  @Column({ name: 'verified_purchase', default: false })
  verifiedPurchase: boolean;
}
