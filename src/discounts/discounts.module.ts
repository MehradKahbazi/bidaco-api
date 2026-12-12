import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Product } from '../products/entities/product.entity';
import { Category } from '../categories/entities/category.entity';
import { Order } from '../orders/entities/order.entity';
import { User } from '../users/entities/user.entity';

import { Coupon } from './entities/coupon.entity';
import { CouponProduct } from './entities/coupon-product.entity';
import { CouponCategory } from './entities/coupon-category.entity';
import { CouponUsage } from './entities/coupon-usage.entity';

import { AdminDiscountsController } from './admin-discounts.controller';
import { AdminDiscountsService } from './admin-discounts.service';
import { DiscountsService } from './discounts.service';

/**
 * Registers coupon management and transactional discount operations.
 *
 * @remarks
 * Provides administrative coupon management and the service used by
 * checkout and order processing to validate, reserve, consume, and
 * release coupon usage.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Coupon,
      CouponProduct,
      CouponCategory,
      CouponUsage,
      Product,
      Category,
      Order,
      User,
    ]),
  ],
  controllers: [AdminDiscountsController],
  providers: [AdminDiscountsService, DiscountsService],
  exports: [TypeOrmModule, DiscountsService],
})
export class DiscountsModule {}
