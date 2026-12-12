import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Coupon } from './entities/coupon.entity';
import { CouponProduct } from './entities/coupon-product.entity';
import { CouponCategory } from './entities/coupon-category.entity';

import { AdminDiscountsController } from './admin-discounts.controller';
import { AdminDiscountsService } from './admin-discounts.service';

/**
 * Registers coupon entities and administrative discount management.
 *
 * @remarks
 * Provides CRUD operations for discount coupons and their product/category
 * eligibility assignments.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Coupon, CouponProduct, CouponCategory])],
  controllers: [AdminDiscountsController],
  providers: [AdminDiscountsService],
  exports: [TypeOrmModule, AdminDiscountsService],
})
export class DiscountsModule {}
