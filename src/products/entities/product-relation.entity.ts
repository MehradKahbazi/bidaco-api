import { Check, Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Product } from './product.entity';
import { ProductRelationType } from '../enums/product-relation-type.enum';

@Entity('product_relations')
@Unique(['product', 'relatedProduct', 'type'])
@Check('`product_id` <> `related_product_id`')
/**
 * Describes a directed relationship between two products.
 */
export class ProductRelation extends AppBaseEntity {
  @ManyToOne(() => Product, (product) => product.relations, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;
  @ManyToOne(() => Product, (product) => product.relatedRelations, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'related_product_id' })
  relatedProduct: Product;
  @Column({ type: 'enum', enum: ProductRelationType })
  type: ProductRelationType;
  @Column({ name: 'sort_order', default: 0 }) sortOrder: number;
}
