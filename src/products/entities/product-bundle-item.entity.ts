import { Check, Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { ProductBundle } from './product-bundle.entity';
import { ProductVariant } from './product-variant.entity';

@Entity('product_bundle_items')
@Check('`quantity` > 0')
/**
 * Defines a product variant and quantity contained in a bundle.
 */
export class ProductBundleItem extends AppBaseEntity {
  @ManyToOne(() => ProductBundle, (bundle) => bundle.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'bundle_id' })
  bundle: ProductBundle;
  @ManyToOne(() => ProductVariant, (variant) => variant.bundleItems, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant;
  @Column({ default: 1 }) quantity: number;
}
