import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  Body,
} from '@nestjs/common';

import { Permissions } from '../common/decorators/permissions.decorator';
import { AdminOrdersService } from './admin-orders.service';
import { AdminOrdersQueryDto } from './dto/admin-orders-query.dto';
import { UpdateAdminOrderStatusDto } from './dto/update-admin-order-status.dto';

/**
 * Exposes administrative endpoints for order management.
 *
 * @remarks
 * Routes:
 * - GET /admin/orders
 * - GET /admin/orders/:id
 * - PATCH /admin/orders/:id/status
 * - PATCH /admin/orders/:id/cancel
 *
 * Each endpoint is protected by its corresponding permission.
 *
 * @class AdminOrdersController
 */
@Controller('admin/orders')
export class AdminOrdersController {
  constructor(private readonly adminOrdersService: AdminOrdersService) {}

  /**
   * Returns a paginated list of orders.
   *
   * @param query Search, filtering, and pagination parameters.
   * @returns Matching orders and pagination metadata.
   */
  @Get()
  @Permissions('orders.read')
  findPage(@Query() query: AdminOrdersQueryDto) {
    return this.adminOrdersService.findPage(query);
  }

  /**
   * Retrieves an order with customer and snapshot details.
   *
   * @param id Order identifier from the route.
   * @returns The requested order.
   */
  @Get(':id')
  @Permissions('orders.read')
  findById(@Param('id', ParseIntPipe) id: number) {
    return this.adminOrdersService.findById(id);
  }

  /**
   * Advances an order to its next permitted status.
   *
   * @param id Order identifier from the route.
   * @param dto Requested target status.
   * @returns The updated order.
   */
  @Patch(':id/status')
  @Permissions('orders.update')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAdminOrderStatusDto,
  ) {
    return this.adminOrdersService.updateStatus(id, dto);
  }

  /**
   * Cancels a pending order and releases its reserved inventory.
   *
   * @param id Order identifier from the route.
   * @returns The canceled order.
   */
  @Patch(':id/cancel')
  @Permissions('orders.cancel')
  cancel(@Param('id', ParseIntPipe) id: number) {
    return this.adminOrdersService.cancel(id);
  }
}
