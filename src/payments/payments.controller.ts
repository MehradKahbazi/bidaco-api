import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PaymentsService } from './payments.service';

/**
 * Exposes customer-facing payment history operations.
 *
 * Customers can only retrieve payments belonging to their own orders.
 */
@ApiTags('Payments')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  /**
   * Retrieves payment attempts and transaction history for a customer order.
   *
   * @param userId Authenticated customer identifier.
   * @param orderId Order identifier.
   * @returns Customer-safe payment history.
   */
  @Get('orders/:orderId')
  @ApiOperation({
    summary: 'Get payment history for a customer order',
  })
  @ApiParam({
    name: 'orderId',
    type: Number,
  })
  getOrderPayments(
    @CurrentUser('sub') userId: number,
    @Param('orderId', ParseIntPipe) orderId: number,
  ) {
    return this.paymentsService.getCustomerOrderPayments(userId, orderId);
  }
}
