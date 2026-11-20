import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AttributesController } from './attributes.controller';
import { AttributesService } from './attributes.service';

import { Attribute } from './entities/attribute.entity';
import { AttributeValue } from './entities/attribute-value.entity';
import { VariantAttributeValue } from './entities/variant-attribute-value.entity';

import { ProductSpecification } from '../products/entities/product-specification.entity';

/**
 * Registers the Attributes feature module.
 *
 * This module owns the administrative API for attribute definitions and
 * their selectable values.
 *
 * The TypeORM repositories registered here cover:
 * - Attribute: the reusable attribute definition.
 * - AttributeValue: predefined values belonging to an attribute.
 * - VariantAttributeValue: assignments of values to product variants.
 * - ProductSpecification: product-level references to attributes and values.
 *
 * ProductSpecification is registered here only as a dependency for checking
 * whether an attribute or value is still in use. Product specification
 * creation and update remain responsibilities of the Products module.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Attribute,
      AttributeValue,
      VariantAttributeValue,
      ProductSpecification,
    ]),
  ],
  controllers: [AttributesController],
  providers: [AttributesService],
  exports: [AttributesService],
})
export class AttributesModule {}
