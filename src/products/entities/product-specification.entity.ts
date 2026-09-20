import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Product } from './product.entity';
import { Attribute } from '../../attributes/entities/attribute.entity';
import { AttributeValue } from '../../attributes/entities/attribute-value.entity';

@Entity('product_specifications')
@Unique(['product', 'attribute'])
/**
 * Stores a named specification displayed for a product.
 */
export class ProductSpecification extends AppBaseEntity {
  @ManyToOne(() => Product, (product) => product.specifications, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;
  @ManyToOne(() => Attribute, (attribute) => attribute.specifications, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'attribute_id' })
  attribute: Attribute;
  @ManyToOne(() => AttributeValue, (value) => value.specifications, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'attribute_value_id' })
  attributeValue: AttributeValue | null;
  @Column({ type: 'varchar', nullable: true, length: 500 }) value:
    string | null;
  @Column({
    name: 'numeric_value',
    type: 'decimal',
    precision: 20,
    scale: 6,
    nullable: true,
  })
  numericValue: string | null;
}
