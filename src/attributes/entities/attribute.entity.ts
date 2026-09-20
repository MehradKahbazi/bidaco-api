import { Column, Entity, Index, OneToMany } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { AttributeType } from '../enums/attribute-type.enum';
import { AttributeScope } from '../enums/attribute-scope.enum';
import { AttributeValue } from './attribute-value.entity';
import { ProductSpecification } from '../../products/entities/product-specification.entity';

@Entity('attributes')
@Index(['slug'], { unique: true })
/**
 * Defines a configurable product or variant attribute.
 */
export class Attribute extends AppBaseEntity {
  @Column({ length: 150 }) name: string;
  @Column({ length: 170, unique: true }) slug: string;
  @Column({ type: 'enum', enum: AttributeType }) type: AttributeType;
  @Column({ type: 'enum', enum: AttributeScope }) scope: AttributeScope;
  @Column({ type: 'varchar', length: 50, nullable: true }) unit: string | null;
  @Column({ default: false }) filterable: boolean;
  @Column({ default: false }) searchable: boolean;
  @Column({ name: 'sort_order', default: 0 }) sortOrder: number;
  @OneToMany(() => AttributeValue, (value) => value.attribute)
  values: AttributeValue[];
  @OneToMany(
    () => ProductSpecification,
    (specification) => specification.attribute,
  )
  specifications: ProductSpecification[];
}
