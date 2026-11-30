import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { BrandsController } from './brands.controller';
import { BrandsService } from './brands.service';

import { Brand } from './entities/brand.entity';
import { Product } from '../products/entities/product.entity';
import { PositiveIdPipe } from '../common/pipes/positive-id.pipe';

/**
 * Registers the Brands feature module.
 *
 * This module owns the administrative API for managing product brands.
 *
 * Registered repositories:
 *
 * - Brand: stores brand information, activation status, and logo references.
 * - Product: used to verify whether a brand is still referenced before
 *   allowing its deletion.
 *
 * Product creation and update remain responsibilities of the Products module.
 * This module manages the reusable brand records that products can reference.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Brand, Product])],
  controllers: [BrandsController],
  providers: [BrandsService, PositiveIdPipe],
  exports: [BrandsService],
})
export class BrandsModule {}
