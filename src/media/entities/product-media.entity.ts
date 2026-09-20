import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Product } from '../../products/entities/product.entity';
import { Media } from './media.entity';

@Entity('product_media')
@Unique(['product', 'media'])
@Index(['product', 'sortOrder'])
/**
 * Associates a media asset with a product and its display settings.
 */
export class ProductMedia extends AppBaseEntity {
  @ManyToOne(() => Product, (product) => product.media, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product: Product;
  @ManyToOne(() => Media, (media) => media.productMedia, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'media_id' })
  media: Media;
  @Column({ type: 'varchar', length: 500, nullable: true }) alt: string | null;
  @Column({ name: 'sort_order', default: 0 }) sortOrder: number;
  @Column({ name: 'is_primary', default: false }) isPrimary: boolean;
}
