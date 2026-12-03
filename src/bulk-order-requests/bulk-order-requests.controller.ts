import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateBulkOrderRequestDto } from './dto/create-bulk-order-request.dto';
import { BulkOrderRequest } from './entities/bulk-order-request.entity';
import { BulkOrderRequestsService } from './bulk-order-requests.service';

/**
 * Exposes customer endpoints for bulk order requests.
 *
 * @remarks
 * Authentication is handled by the application's global guards.
 * @ApiBearerAuth() documents the required JWT authentication in Swagger.
 */
@ApiTags('Bulk Order Requests')
@ApiBearerAuth()
@Controller('bulk-order-requests')
export class BulkOrderRequestsController {
  constructor(
    private readonly bulkOrderRequestsService: BulkOrderRequestsService,
  ) {}

  /**
   * Creates a new bulk order request for the authenticated customer.
   *
   * @param customerId ID extracted from the authenticated user's JWT.
   * @param dto Requested variants, quantities, and optional customer note.
   * @remarks
   * @Post() exposes this operation through POST /bulk-order-requests.
   * @Body() validates and transforms the incoming request payload.
   * @returns The created bulk request with its items.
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
}
