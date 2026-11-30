import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AttributesController } from './attributes.controller';
import { AttributesService } from './attributes.service';

import { Attribute } from './entities/attribute.entity';
import { AttributeValue } from './entities/attribute-value.entity';
import { VariantAttributeValue } from './entities/variant-attribute-value.entity';

import { ProductSpecification } from '../products/entities/product-specification.entity';

import { PositiveIdPipe } from '../common/pipes/positive-id.pipe';

/**
 * Registers the Attributes feature module.
 *
 * This module manages attribute definitions and their selectable values.
 *
 * ProductSpecification is registered as a dependency because the
 * AttributesService needs to check whether attributes and values are
 * referenced by product specifications before destructive operations.
 *
 * Product specification creation and updates remain the responsibility
 * of the Products module.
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
  providers: [AttributesService, PositiveIdPipe],
  exports: [AttributesService],
})
export class AttributesModule {}
