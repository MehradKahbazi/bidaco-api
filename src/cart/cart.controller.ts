import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';

import { CartService } from './cart.service';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';

/**
 * Provides authenticated customer shopping-cart endpoints.
 *
 * Every operation is scoped to the currently authenticated user.
 */
@ApiTags('Cart')
@ApiBearerAuth()
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  /**
   * Retrieves the current customer's cart.
   *
   * @param userId Authenticated customer identifier.
   * @returns Cart items and calculated totals.
   */
  @Get()
  @ApiOperation({ summary: 'Get my shopping cart' })
  findMyCart(@CurrentUser('sub') userId: number) {
    return this.cartService.findMyCart(userId);
  }

  /**
   * Adds a product variant to the current customer's cart.
   *
   * @param userId Authenticated customer identifier.
   * @param dto Variant identifier and quantity.
   * @returns Updated cart.
   */
  @Post('items')
  @ApiOperation({ summary: 'Add an item to my cart' })
  addItem(@CurrentUser('sub') userId: number, @Body() dto: AddCartItemDto) {
    return this.cartService.addItem(userId, dto);
  }

  /**
   * Updates the total quantity of a cart item.
   *
   * @param userId Authenticated customer identifier.
   * @param itemId Cart item identifier.
   * @param dto New total quantity.
   * @returns Updated cart.
   */
  @Patch('items/:id')
  @ApiOperation({ summary: 'Update a cart item quantity' })
  @ApiParam({ name: 'id', type: Number })
  updateItem(
    @CurrentUser('sub') userId: number,
    @Param('id', ParseIntPipe) itemId: number,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.cartService.updateItem(userId, itemId, dto);
  }

  /**
   * Removes one item from the current customer's cart.
   *
   * @param userId Authenticated customer identifier.
   * @param itemId Cart item identifier.
   * @returns Updated cart.
   */
  @Delete('items/:id')
  @ApiOperation({ summary: 'Remove an item from my cart' })
  @ApiParam({ name: 'id', type: Number })
  removeItem(
    @CurrentUser('sub') userId: number,
    @Param('id', ParseIntPipe) itemId: number,
  ) {
    return this.cartService.removeItem(userId, itemId);
  }

  /**
   * Removes every item from the current customer's cart.
   *
   * @param userId Authenticated customer identifier.
   * @returns Empty cart response.
   */
  @Delete()
  @ApiOperation({ summary: 'Clear my shopping cart' })
  clearCart(@CurrentUser('sub') userId: number) {
    return this.cartService.clearCart(userId);
  }
}
