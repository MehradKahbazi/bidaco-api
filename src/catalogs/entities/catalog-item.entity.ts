import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Catalog } from './catalog.entity';
import { Product } from '../../products/entities/product.entity';
import { ProductVariant } from '../../products/entities/product-variant.entity';
@Entity('catalog_items')
@Index(['catalog', 'sortOrder'])
@Index(['product'])
@Index(['variant'])
/**
 * Links a product to a catalog at a defined display position.
 */
export class CatalogItem extends AppBaseEntity {
  @ManyToOne(() => Catalog, (catalog) => catalog.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'catalog_id' })
  catalog: Catalog;
  @ManyToOne(() => Product, (product) => product.catalogItems, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;
  @ManyToOne(() => ProductVariant, (variant) => variant.catalogItems, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant | null;
  @Column({ name: 'sort_order', default: 0 }) sortOrder: number;
  @Column({
    name: 'custom_title',
    type: 'varchar',
    length: 250,
    nullable: true,
  })
  customTitle: string | null;
  @Column({ name: 'custom_description', type: 'text', nullable: true })
  customDescription: string | null;
  @Column({
    name: 'custom_image',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  customImage: string | null;
}
