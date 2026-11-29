import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  Unique,
} from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Attribute } from './attribute.entity';
import { VariantAttributeValue } from './variant-attribute-value.entity';
import { ProductSpecification } from '../../products/entities/product-specification.entity';

/**
 * Stores a selectable value belonging to an attribute.
 *
 * For example, the Color attribute may contain values such as
 * Red, Blue, and Green.
 *
 * Attribute values can be assigned to product variants or used
 * directly in product specifications.
 */
@Entity('attribute_values')
@Unique(['attribute', 'value'])
export class AttributeValue extends AppBaseEntity {
  /**
   * The attribute to which this value belongs.
   *
   * Each value must be associated with an attribute.
   *
   * Deleting the parent attribute cascades to its values.
   */
  @ManyToOne(() => Attribute, (attribute) => attribute.values, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'attribute_id' })
  attribute: Attribute;

  /**
   * Human-readable value of the attribute.
   *
   * Examples: Red, Blue, XL, Cotton.
   *
   * The combination of attribute and value must be unique.
   */
  @Column({ length: 250 })
  value: string;

  /**
   * URL-friendly identifier of the value.
   *
   * Can be null when a slug is not required.
   */
  @Column({ type: 'varchar', length: 270, nullable: true })
  slug: string | null;

  /**
   * Hexadecimal color code associated with the value.
   *
   * Primarily useful for color attributes.
   *
   * Example: #FF0000.
   *
   * Can be null for non-color attributes.
   */
  @Column({ name: 'color_hex', type: 'varchar', length: 20, nullable: true })
  colorHex: string | null;

  /**
   * Controls the display order of this value.
   *
   * Can be null when no specific ordering is assigned.
   */
  @Column({ name: 'sort_order', type: 'int', nullable: true })
  sortOrder: number | null;

  /**
   * Product variant assignments that use this attribute value.
   *
   * For example, a product variant may use the Red color value.
   */
  @OneToMany(() => VariantAttributeValue, (item) => item.attributeValue)
  variantValues: VariantAttributeValue[];

  /**
   * Product specifications that reference this attribute value.
   *
   * Allows a predefined value to be reused in product-level specifications.
   */
  @OneToMany(
    () => ProductSpecification,
    (specification) => specification.attributeValue,
  )
  specifications: ProductSpecification[];
}
