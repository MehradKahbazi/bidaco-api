import { Check, Column, Entity, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { ProductBundle } from './product-bundle.entity';
import { ProductVariant } from './product-variant.entity';

/**
 * Represents one variant and its quantity inside a product bundle.
 *
 * The bundle relation cascades when the parent bundle is deleted.
 * The variant relation uses RESTRICT to prevent deleting a variant
 * while it is referenced by a bundle item.
 *
 * @class ProductBundleItem
 */
@Entity('product_bundle_items')
@Check('`quantity` > 0')
export class ProductBundleItem extends AppBaseEntity {
  /**
   * The bundle containing this item.
   *
   * Deleting the bundle cascades to its item records.
   */
  @ManyToOne(() => ProductBundle, (bundle) => bundle.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'bundle_id' })
  bundle: ProductBundle;

  /**
   * The product variant included in the bundle.
   *
   * The database prevents deleting a referenced variant.
   */
  @ManyToOne(() => ProductVariant, (variant) => variant.bundleItems, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant;

  /**
   * Number of units of the variant included in the bundle.
   *
   * Defaults to one and must be greater than zero.
   */
  @Column({ default: 1 })
  quantity: number;
}
