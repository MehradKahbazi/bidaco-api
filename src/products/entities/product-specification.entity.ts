import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Product } from './product.entity';
import { Attribute } from '../../attributes/entities/attribute.entity';
import { AttributeValue } from '../../attributes/entities/attribute-value.entity';

/**
 * Stores a product-level specification.
 *
 * A specification associates a product with an Attribute and may represent
 * its value through an AttributeValue, a text value, or a numeric value.
 *
 * The database allows only one specification for each product-attribute pair.
 *
 * @class ProductSpecification
 */
@Entity('product_specifications')
@Unique(['product', 'attribute'])
export class ProductSpecification extends AppBaseEntity {
  /**
   * The product that owns this specification.
   *
   * Deleting the product cascades to its specifications.
   */
  @ManyToOne(() => Product, (product) => product.specifications, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  /**
   * The attribute described by this specification.
   *
   * The referenced attribute cannot be deleted while this specification
   * references it because the relation uses RESTRICT.
   */
  @ManyToOne(() => Attribute, (attribute) => attribute.specifications, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'attribute_id' })
  attribute: Attribute;

  /**
   * Optional predefined attribute value for this specification.
   *
   * If the referenced AttributeValue is deleted, this relation is set to null.
   */
  @ManyToOne(() => AttributeValue, (value) => value.specifications, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'attribute_value_id' })
  attributeValue: AttributeValue | null;

  /**
   * Optional textual value of the specification.
   *
   * This field can be used when the specification is not represented by
   * a predefined AttributeValue.
   */
  @Column({ type: 'varchar', nullable: true, length: 500 })
  value: string | null;

  /**
   * Optional numeric value of the specification.
   *
   * Stored as a decimal with precision 20 and scale 6 to preserve
   * fractional numeric values.
   */
  @Column({
    name: 'numeric_value',
    type: 'decimal',
    precision: 20,
    scale: 6,
    nullable: true,
  })
  numericValue: string | null;
}
