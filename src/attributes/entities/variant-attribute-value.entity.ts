import { Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { ProductVariant } from '../../products/entities/product-variant.entity';
import { AttributeValue } from './attribute-value.entity';

@Entity('variant_attribute_values')
@Unique(['variant', 'attributeValue'])
/**
 * Associates a product variant with an attribute value.
 */
export class VariantAttributeValue extends AppBaseEntity {
  @ManyToOne(() => ProductVariant, (variant) => variant.attributeValues, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant;
  @ManyToOne(() => AttributeValue, (value) => value.variantValues, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'attribute_value_id' })
  attributeValue: AttributeValue;
}
