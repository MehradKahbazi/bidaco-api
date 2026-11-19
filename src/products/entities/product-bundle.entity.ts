import { Check, Column, Entity, Index, OneToMany } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { ProductBundleType } from '../enums/product-bundle-type.enum';
import { ProductBundleItem } from './product-bundle-item.entity';

/**
 * Represents a bundle composed of product variants.
 *
 * A bundle has its own name, slug, type, price, and active state.
 * Its contents are stored as ProductBundleItem records.
 *
 * @class ProductBundle
 */
@Entity('product_bundles')
@Index(['slug'], { unique: true })
@Check('`price` >= 0')
export class ProductBundle extends AppBaseEntity {
  /**
   * Display name of the bundle.
   */
  @Column({ length: 250 })
  name: string;

  /**
   * Unique URL-friendly identifier of the bundle.
   */
  @Column({ length: 270 })
  slug: string;

  /**
   * Optional description explaining the bundle contents.
   */
  @Column({
    type: 'text',
    nullable: true,
  })
  description: string | null;

  /**
   * Composition mode of the bundle.
   *
   * The available modes are defined by ProductBundleType.
   */
  @Column({
    type: 'enum',
    enum: ProductBundleType,
  })
  type: ProductBundleType;

  /**
   * Selling price assigned to the bundle.
   *
   * Stored as a decimal with precision 15 and scale 0.
   * Negative values are rejected by a database check constraint.
   */
  @Column({
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  price: string;

  /**
   * Indicates whether the bundle is enabled.
   *
   * Defaults to true.
   */
  @Column({ default: true })
  active: boolean;

  /**
   * Variant entries included in this bundle.
   *
   * Each entry identifies a product variant and the quantity included.
   */
  @OneToMany(() => ProductBundleItem, (item) => item.bundle)
  items: ProductBundleItem[];
}
