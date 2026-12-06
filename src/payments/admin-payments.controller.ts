import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Permissions } from '../common/decorators/permissions.decorator';

import { AdminPaymentsQueryDto } from './dto/admin-payments-query.dto';
import { CreateManualTestPaymentDto } from './dto/create-manual-test-payment.dto';
import { ReviewManualTestPaymentDto } from './dto/review-manual-test-payment.dto';
import { PaymentsService } from './payments.service';

/**
 * Exposes permission-protected administrative payment operations.
 *
 * Manual test payment creation and review are restricted to users
 * with the payments.update permission.
 */
@ApiTags('Admin Payments')
@ApiBearerAuth()
@Controller('admin/payments')
export class AdminPaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  /**
   * Retrieves a paginated list of payments.
   *
   * @param query Pagination and filtering options.
   * @returns Payments and pagination metadata.
   */
  @Get()
  @Permissions('payments.read')
  @ApiOperation({
    summary: 'Get administrative payments',
  })
  getPayments(@Query() query: AdminPaymentsQueryDto) {
    return this.paymentsService.getAdminPayments(query);
  }

  /**
   * Retrieves payment details and transaction history.
   *
   * @param paymentId Payment identifier.
   * @returns Payment details.
   */
  @Get(':paymentId')
  @Permissions('payments.read')
  @ApiOperation({
    summary: 'Get payment details',
  })
  @ApiParam({
    name: 'paymentId',
    type: Number,
  })
  getPaymentById(@Param('paymentId', ParseIntPipe) paymentId: number) {
    return this.paymentsService.getAdminPaymentById(paymentId);
  }

  /**
   * Creates an internal manual test payment for a pending order.
   *
   * The payment amount is derived from the order by the backend.
   *
   * @param performedByUserId Authenticated administrator identifier.
   * @param orderId Order identifier.
   * @param dto Optional administrative note.
   * @returns Created payment and transaction history.
   */
  @Post('orders/:orderId/manual-test')
  @Permissions('payments.update')
  @ApiOperation({
    summary: 'Create an internal manual test payment',
  })
  @ApiParam({
    name: 'orderId',
    type: Number,
  })
  createManualTestPayment(
    @CurrentUser('sub') performedByUserId: number,
    @Param('orderId', ParseIntPipe) orderId: number,
    @Body() dto: CreateManualTestPaymentDto,
  ) {
    return this.paymentsService.createManualTestPayment(
      orderId,
      performedByUserId,
      dto,
    );
  }

  /**
   * Approves or rejects a pending manual test payment.
   *
   * A successful review also confirms the associated order atomically.
   *
   * @param performedByUserId Authenticated administrator identifier.
   * @param paymentId Payment identifier.
   * @param dto Review result and optional note.
   * @returns Updated payment and transaction history.
   */
  @Patch(':paymentId/review')
  @Permissions('payments.update')
  @ApiOperation({
    summary: 'Review a manual test payment',
  })
  @ApiParam({
    name: 'paymentId',
    type: Number,
  })
  reviewManualTestPayment(
    @CurrentUser('sub') performedByUserId: number,
    @Param('paymentId', ParseIntPipe) paymentId: number,
    @Body() dto: ReviewManualTestPaymentDto,
  ) {
    return this.paymentsService.reviewManualTestPayment(
      paymentId,
      performedByUserId,
      dto,
    );
  }
}
