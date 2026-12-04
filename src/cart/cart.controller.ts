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

import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import { CartService } from './cart.service';

/**
 * Provides authenticated customer shopping-cart endpoints.
 *
 * Every operation is scoped to the currently authenticated user.
 *
 * @remarks
 * All routes are registered under the `cart` prefix.
 * Authentication is documented through ApiBearerAuth.
 */
@ApiTags('Cart')
@ApiBearerAuth()
@Controller('cart')
export class CartController {
  /**
   * Creates the CartController and injects its required service.
   *
   * @param cartService Service responsible for cart operations.
   */
  constructor(private readonly cartService: CartService) {}

  /**
   * Retrieves the current customer's cart.
   *
   * @param userId Authenticated customer identifier extracted
   * from the current user's JWT subject.
   * @returns Cart items and calculated totals.
   *
   * @remarks
   * Handles GET /cart.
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
   * @param dto Variant identifier and quantity to add.
   * @returns Updated cart.
   *
   * @remarks
   * Handles POST /cart/items.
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
   * @param itemId Identifier of the cart item to update.
   * @param dto New total quantity.
   * @returns Updated cart.
   *
   * @remarks
   * Handles PATCH /cart/items/:id.
   */
  @Patch('items/:id')
  @ApiOperation({ summary: 'Update a cart item quantity' })
  @ApiParam({
    name: 'id',
    type: Number,
    description: 'Cart item identifier.',
  })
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
   * @param itemId Identifier of the cart item to remove.
   * @returns Updated cart.
   *
   * @remarks
   * Handles DELETE /cart/items/:id.
   */
  @Delete('items/:id')
  @ApiOperation({ summary: 'Remove an item from my cart' })
  @ApiParam({
    name: 'id',
    type: Number,
    description: 'Cart item identifier.',
  })
  removeItem(
    @CurrentUser('sub') userId: number,
    @Param('id', ParseIntPipe) itemId: number,
  ) {
    return this.cartService.removeItem(userId, itemId);
  }

  /**
   * Removes every item from the current customer's cart.
   *
   * The cart itself remains available for future shopping sessions.
   *
   * @param userId Authenticated customer identifier.
   * @returns Empty cart response.
   *
   * @remarks
   * Handles DELETE /cart.
   */
  @Delete()
  @ApiOperation({ summary: 'Clear my shopping cart' })
  clearCart(@CurrentUser('sub') userId: number) {
    return this.cartService.clearCart(userId);
  }
}
