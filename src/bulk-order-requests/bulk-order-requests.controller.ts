import { Body, Controller, Param, ParseIntPipe, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateBulkOrderRequestDto } from './dto/create-bulk-order-request.dto';
import { CreatePaymentEvidenceDto } from './dto/create-payment-evidence.dto';
import { BulkOrderRequest } from './entities/bulk-order-request.entity';
import { BulkOrderRequestPaymentEvidence } from './entities/bulk-order-request-payment-evidence.entity';
import { BulkOrderRequestsService } from './bulk-order-requests.service';

/**
 * Exposes customer-facing bulk order request endpoints.
 *
 * @remarks
 * @Controller() registers the bulk order request route prefix.
 * @ApiBearerAuth() documents the authentication requirement in Swagger.
 * Authentication and authorization are enforced by application-wide guards.
 */
@ApiTags('Bulk Order Requests')
@ApiBearerAuth()
@Controller('bulk-order-requests')
export class BulkOrderRequestsController {
  /**
   * Initializes the controller dependencies.
   *
   * @param bulkOrderRequestsService Service handling bulk order operations.
   * @remarks
   * NestJS injects the service through its dependency injection system.
   * @returns void
   */
  constructor(
    private readonly bulkOrderRequestsService: BulkOrderRequestsService,
  ) {}

  /**
   * Creates a new bulk order request for the authenticated customer.
   *
   * @param customerId ID of the authenticated customer.
   * @param dto Requested variants, quantities, and optional customer note.
   * @remarks
   * @Post() registers the request creation endpoint.
   * @Body() validates and extracts the request payload.
   * @CurrentUser() retrieves the authenticated customer's identifier.
   * @returns The created bulk order request with its items.
   */
  @Post()
  @ApiOperation({ summary: 'Create a bulk order request' })
  @ApiCreatedResponse({
    description: 'Bulk order request created successfully.',
    type: BulkOrderRequest,
  })
  create(
    @CurrentUser('sub') customerId: number,
    @Body() dto: CreateBulkOrderRequestDto,
  ): Promise<BulkOrderRequest> {
    return this.bulkOrderRequestsService.create(customerId, dto);
  }

  /**
   * Submits payment evidence for an existing bulk order request.
   *
   * @param customerId ID of the authenticated customer.
   * @param requestId ID of the bulk order request.
   * @param dto Payment tracking number, receipt image, and description.
   * @remarks
   * @Post() registers the payment evidence submission endpoint.
   * @Param() extracts and validates the request identifier.
   * @Body() receives the payment evidence payload.
   * @CurrentUser() identifies the customer submitting the evidence.
   * @returns The newly created payment evidence record.
   */
  @Post(':requestId/payment-evidence')
  @ApiOperation({ summary: 'Submit payment evidence for a bulk order request' })
  @ApiParam({
    name: 'requestId',
    type: Number,
    description: 'Bulk order request identifier.',
  })
  @ApiCreatedResponse({
    description: 'Payment evidence submitted successfully.',
    type: BulkOrderRequestPaymentEvidence,
  })
  submitPaymentEvidence(
    @CurrentUser('sub') customerId: number,
    @Param('requestId', ParseIntPipe) requestId: number,
    @Body() dto: CreatePaymentEvidenceDto,
  ): Promise<BulkOrderRequestPaymentEvidence> {
    return this.bulkOrderRequestsService.submitPaymentEvidence(
      customerId,
      requestId,
      dto,
    );
  }
}
