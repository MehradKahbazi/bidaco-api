import { Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { ProductVariant } from '../../products/entities/product-variant.entity';
import { AttributeValue } from './attribute-value.entity';

/**
 * Associates a product variant with one of an attribute's predefined values.
 *
 * For example:
 * - Product variant: Red T-shirt
 * - Attribute value: Red
 *
 * This entity represents the assignment between a product variant
 * and an AttributeValue.
 */
@Entity('variant_attribute_values')
@Unique(['variant', 'attributeValue'])
export class VariantAttributeValue extends AppBaseEntity {
  /**
   * The product variant that owns this attribute value assignment.
   *
   * Deleting the product variant cascades to its assignments.
   */
  @ManyToOne(() => ProductVariant, (variant) => variant.attributeValues, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant;

  /**
   * The predefined attribute value assigned to the variant.
   *
   * The referenced value cannot be deleted while this assignment exists
   * because the relation uses RESTRICT.
   *
   * The same attribute value cannot be assigned more than once
   * to the same product variant.
   */
  @ManyToOne(() => AttributeValue, (value) => value.variantValues, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'attribute_value_id' })
  attributeValue: AttributeValue;
}
