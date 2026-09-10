import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../../common/database/entities/app-base.entity';
import { ProductVariant } from './product-variant.entity';

@Entity('product_price_history')
@Index(['variant', 'createdAt'])
export class ProductPriceHistory extends AppBaseEntity {
  @ManyToOne(() => ProductVariant, (variant) => variant.priceHistory, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant;
  @Column({ type: 'decimal', precision: 15, scale: 0 }) price: string;
  @Column({
    name: 'compare_price',
    type: 'decimal',
    precision: 15,
    scale: 0,
    nullable: true,
  })
  comparePrice: string | null;
  @Column({ type: 'varchar', length: 255, nullable: true }) reason:
    string | null;
}
