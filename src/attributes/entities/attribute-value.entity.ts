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

@Entity('attribute_values')
@Unique(['attribute', 'value'])
/**
 * Stores one selectable value for an attribute.
 */
export class AttributeValue extends AppBaseEntity {
  @ManyToOne(() => Attribute, (attribute) => attribute.values, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'attribute_id' })
  attribute: Attribute;
  @Column({ length: 250 }) value: string;
  @Column({ type: 'varchar', length: 270, nullable: true }) slug: string | null;
  @Column({ name: 'color_hex', type: 'varchar', length: 20, nullable: true })
  colorHex: string | null;
  @Column({ name: 'sort_order', type: 'int', nullable: true }) sortOrder:
    number | null;
  @OneToMany(() => VariantAttributeValue, (item) => item.attributeValue)
  variantValues: VariantAttributeValue[];
  @OneToMany(
    () => ProductSpecification,
    (specification) => specification.attributeValue,
  )
  specifications: ProductSpecification[];
}
