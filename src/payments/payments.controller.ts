import { Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';

import { PaymentsService } from './payments.service';

/**
 * Exposes customer payment operations.
 *
 * @class PaymentsController
 */
@ApiTags('Payments')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  /**
   * Creates the payments controller.
   *
   * @param paymentsService Payment service.
   */
  constructor(private readonly paymentsService: PaymentsService) {}

  /**
   * Retrieves payment history for a customer's order.
   *
   * @param userId Authenticated customer identifier.
   * @param orderId Order identifier.
   * @returns Customer-safe payment history.
   */
  @Get('orders/:orderId')
  @ApiOperation({
    summary: 'Get order payments',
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

  /**
   * Processes a simulated test gateway payment for a customer's order.
   *
   * The payment amount is calculated by the backend.
   * The order is confirmed automatically after successful payment.
   *
   * @param userId Authenticated customer identifier.
   * @param orderId Order identifier.
   * @returns Updated customer-safe payment history.
   */
  @Post('orders/:orderId/test')
  @ApiOperation({
    summary: 'Process a simulated test gateway payment',
  })
  @ApiParam({
    name: 'orderId',
    type: Number,
  })
  processTestGatewayPayment(
    @CurrentUser('sub') userId: number,
    @Param('orderId', ParseIntPipe) orderId: number,
  ) {
    return this.paymentsService.processTestGatewayPayment(userId, orderId);
  }
}
