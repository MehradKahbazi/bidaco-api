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

import { DiscountsController } from './discounts.controller';
import { AdminDiscountsController } from './admin-discounts.controller';

import { DiscountsService } from './discounts.service';
import { AdminDiscountsService } from './admin-discounts.service';

/**
 * Registers coupon management and transactional discount operations.
 *
 * @remarks
 * Provides customer-facing coupon validation, administrative coupon
 * management, and transactional coupon usage operations.
 *
 * DiscountsService is exported for order creation, payment confirmation,
 * and order cancellation workflows.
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
  controllers: [DiscountsController, AdminDiscountsController],
  providers: [DiscountsService, AdminDiscountsService],
  exports: [TypeOrmModule, DiscountsService],
})
export class DiscountsModule {}
