import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { Permissions } from '../common/decorators/permissions.decorator';

import { AdminPaymentsQueryDto } from './dto/admin-payments-query.dto';
import { PaymentsService } from './payments.service';

/**
 * Exposes permission-protected administrative payment operations.
 *
 * Administrators can only view ordinary order payments.
 * Payment processing and order confirmation are handled automatically
 * by the customer payment flow.
 *
 * Bulk order payment reviews are handled independently
 * by the Bulk Orders module.
 *
 * @class AdminPaymentsController
 */
@ApiTags('Admin Payments')
@ApiBearerAuth()
@Controller('admin/payments')
export class AdminPaymentsController {
  /**
   * Creates the administrative payments controller.
   *
   * @param paymentsService Payment service.
   */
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
}
