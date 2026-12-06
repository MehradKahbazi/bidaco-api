import { Injectable } from '@nestjs/common';

import { AdminOrdersQueryDto } from './dto/admin-orders-query.dto';
import { UpdateAdminOrderStatusDto } from './dto/update-admin-order-status.dto';
import { AdminOrdersQueryService } from './admin-orders/admin-orders-query.service';
import { AdminOrdersUpdateService } from './admin-orders/admin-orders-update.service';

/**
 * Coordinates administrative order operations.
 *
 * Read operations and order mutations are delegated to focused services
 * to keep the administrative service small and maintainable.
 *
 * @class AdminOrdersService
 */
@Injectable()
export class AdminOrdersService {
  constructor(
    private readonly queryService: AdminOrdersQueryService,
    private readonly updateService: AdminOrdersUpdateService,
  ) {}

  /**
   * Returns a paginated administrative order listing.
   *
   * @param query Search and filtering parameters.
   * @returns Orders and pagination metadata.
   */
  findPage(query: AdminOrdersQueryDto) {
    return this.queryService.findPage(query);
  }

  /**
   * Retrieves an order with its customer and snapshot information.
   *
   * @param id Order identifier.
   * @returns The requested order.
   */
  findById(id: number) {
    return this.queryService.findById(id);
  }

  /**
   * Changes an order to its next permitted status.
   *
   * @param id Order identifier.
   * @param dto Requested target status.
   * @returns The updated order.
   */
  updateStatus(id: number, dto: UpdateAdminOrderStatusDto) {
    return this.updateService.updateStatus(id, dto);
  }

  /**
   * Cancels an order and releases its reserved inventory.
   *
   * @param id Order identifier.
   * @returns The canceled order.
   */
  cancel(id: number) {
    return this.updateService.cancel(id);
  }
}
