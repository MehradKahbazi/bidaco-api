import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ProductVariant } from '../products/entities/product-variant.entity';

import { Cart } from './entities/cart.entity';
import { CartItem } from './entities/cart-item.entity';

import { CartController } from './cart.controller';
import { CartService } from './cart.service';

/**
 * Registers cart persistence dependencies and customer cart endpoints.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Cart, CartItem, ProductVariant])],
  controllers: [CartController],
  providers: [CartService],
  exports: [CartService],
})
export class CartModule {}
