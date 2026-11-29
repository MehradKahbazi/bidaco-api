import { Column, Entity, Index, OneToMany } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { AttributeType } from '../enums/attribute-type.enum';
import { AttributeScope } from '../enums/attribute-scope.enum';
import { AttributeValue } from './attribute-value.entity';
import { ProductSpecification } from '../../products/entities/product-specification.entity';

/**
 * Defines a configurable product or variant attribute.
 *
 * Attributes describe additional characteristics of products or variants,
 * such as color, size, material, brand, or weight.
 *
 * Each attribute has a unique slug and can contain multiple predefined values.
 */
@Entity('attributes')
@Index(['slug'], { unique: true })
export class Attribute extends AppBaseEntity {
  /**
   * Human-readable name of the attribute.
   *
   * Example: Color, Size, Material.
   */
  @Column({ length: 150 })
  name: string;

  /**
   * Unique URL-friendly identifier of the attribute.
   *
   * Used for identifying attributes in APIs and internal operations.
   */
  @Column({ length: 170 })
  slug: string;

  /**
   * Defines the data type of the attribute.
   *
   * Determines how attribute values should be stored and validated.
   */
  @Column({ type: 'enum', enum: AttributeType })
  type: AttributeType;

  /**
   * Defines where the attribute is applicable.
   *
   * For example, an attribute can belong to a product
   * or to a product variant.
   */
  @Column({ type: 'enum', enum: AttributeScope })
  scope: AttributeScope;

  /**
   * Optional measurement unit associated with the attribute.
   *
   * Examples: kg, cm, mm.
   *
   * Can be null when the attribute does not require a unit.
   */
  @Column({ type: 'varchar', length: 50, nullable: true })
  unit: string | null;

  /**
   * Determines whether the attribute can be used as a product filter.
   *
   * Defaults to false.
   */
  @Column({ default: false })
  filterable: boolean;

  /**
   * Determines whether the attribute is included in searchable product data.
   *
   * Defaults to false.
   */
  @Column({ default: false })
  searchable: boolean;

  /**
   * Determines whether the attribute is active.
   *
   * Inactive attributes can be excluded from new catalog operations
   * without deleting their existing values or product references.
   *
   * Existing attributes remain active by default.
   */
  @Column({ default: true })
  active: boolean;

  /**
   * Controls the display order of the attribute.
   *
   * Lower values are displayed before higher values.
   *
   * Defaults to 0.
   */
  @Column({ name: 'sort_order', default: 0 })
  sortOrder: number;

  /**
   * Predefined values belonging to this attribute.
   *
   * For example, a Color attribute may have Red, Blue, and Green values.
   */
  @OneToMany(() => AttributeValue, (value) => value.attribute)
  values: AttributeValue[];

  /**
   * Product specifications associated with this attribute.
   *
   * Provides the relation between an attribute and its
   * assigned product specification records.
   */
  @OneToMany(
    () => ProductSpecification,
    (specification) => specification.attribute,
  )
  specifications: ProductSpecification[];
}
