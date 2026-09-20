import { Check, Column, Entity, Index, OneToMany } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { ProductBundleType } from '../enums/product-bundle-type.enum';
import { ProductBundleItem } from './product-bundle-item.entity';

@Entity('product_bundles')
@Index(['slug'], { unique: true })
@Check('`price` >= 0')
/**
 * Represents a bundle definition composed of product variants.
 */
export class ProductBundle extends AppBaseEntity {
  @Column({ length: 250 })
  name: string;

  @Column({ length: 270 })
  slug: string;

  @Column({
    type: 'text',
    nullable: true,
  })
  description: string | null;

  @Column({
    type: 'enum',
    enum: ProductBundleType,
  })
  type: ProductBundleType;

  @Column({
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  price: string;

  @Column({ default: true })
  active: boolean;

  @OneToMany(() => ProductBundleItem, (item) => item.bundle)
  items: ProductBundleItem[];
}
