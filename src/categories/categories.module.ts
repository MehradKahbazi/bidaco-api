import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Product } from '../products/entities/product.entity';

import { AdminCategoriesController } from './admin-categories.controller';
import { AdminCategoriesService } from './admin-categories.service';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from './categories.service';
import { Category } from './entities/category.entity';
import { PositiveCategoryIdPipe } from './pipes/positive-category-id.pipe';

/**
 * Configures public and administrator category features.
 *
 * @remarks
 * The public controller remains read-only.
 * Administrator operations are exposed through a separate authenticated
 * controller and service.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Category, Product])],
  controllers: [CategoriesController, AdminCategoriesController],
  providers: [
    CategoriesService,
    AdminCategoriesService,
    PositiveCategoryIdPipe,
  ],
  exports: [CategoriesService, AdminCategoriesService],
})
export class CategoriesModule {}
