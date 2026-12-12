import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';

import { DiscountsService } from './discounts.service';
import { ValidateCouponDto } from './dto/validate-coupon.dto';

/**
 * Exposes customer-facing coupon validation operations.
 *
 * @remarks
 * Coupon validation uses the authenticated customer's online cart.
 * Preview requests never reserve coupon usage.
 */
@ApiTags('Discounts')
@ApiBearerAuth()
@Controller('discounts')
export class DiscountsController {
  /**
   * Creates the customer discounts controller.
   *
   * @param discountsService - Coupon validation and calculation service.
   */
  constructor(private readonly discountsService: DiscountsService) {}

  /**
   * Validates a coupon and calculates its discount for the current cart.
   *
   * @param userId - Authenticated customer's identifier.
   * @param dto - Coupon code submitted by the customer.
   * @returns Coupon details and calculated discount preview.
   *
   * @remarks
   * Handles POST /discounts/validate.
   * The coupon is validated again during order creation.
   */
  @Post('validate')
  @ApiOperation({
    summary: 'Validate a coupon against the customer cart',
    description:
      'Calculates the applicable coupon discount for online-eligible cart items without reserving coupon usage.',
  })
  async validate(
    @CurrentUser('sub') userId: number,
    @Body() dto: ValidateCouponDto,
  ) {
    return this.discountsService.validateForCart(userId, dto.code);
  }
}
