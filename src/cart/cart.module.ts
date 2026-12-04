import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ProductVariant } from '../products/entities/product-variant.entity';

import { CartController } from './cart.controller';
import { CartService } from './cart.service';
import { Cart } from './entities/cart.entity';
import { CartItem } from './entities/cart-item.entity';

/**
 * Registers the shopping cart feature dependencies.
 *
 * Configures TypeORM repositories required by cart operations,
 * registers the customer-facing cart controller, and provides
 * the CartService for dependency injection.
 *
 * @remarks
 * CartService is exported so other feature modules, such as Orders,
 * can reuse cart-related business logic when required.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Cart, CartItem, ProductVariant])],
  controllers: [CartController],
  providers: [CartService],
  exports: [CartService],
})
export class CartModule {}
