import { Check, Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Product } from './product.entity';
import { ProductRelationType } from '../enums/product-relation-type.enum';

/**
 * Represents a directed relationship between two products.
 *
 * The source product is connected to a related product using a specific
 * ProductRelationType. The same source, target, and relation type combination
 * cannot be stored more than once.
 *
 * A product cannot be related to itself.
 *
 * @class ProductRelation
 */
@Entity('product_relations')
@Unique(['product', 'relatedProduct', 'type'])
@Check('`product_id` <> `related_product_id`')
export class ProductRelation extends AppBaseEntity {
  /**
   * The source product that owns this relationship.
   *
   * Deleting the source product cascades to this relation record.
   */
  @ManyToOne(() => Product, (product) => product.relations, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  /**
   * The target product associated with the source product.
   *
   * Deleting the related product also cascades to this relation record.
   */
  @ManyToOne(() => Product, (product) => product.relatedRelations, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'related_product_id' })
  relatedProduct: Product;

  /**
   * The semantic type of the relationship.
   *
   * Examples include related, similar, complementary, and frequently
   * bought together products.
   */
  @Column({ type: 'enum', enum: ProductRelationType })
  type: ProductRelationType;

  /**
   * Display order of this relationship within its group.
   *
   * Defaults to zero.
   */
  @Column({ name: 'sort_order', default: 0 })
  sortOrder: number;
}
