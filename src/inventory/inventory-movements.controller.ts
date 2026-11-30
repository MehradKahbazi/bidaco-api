import { Controller, Get, Query } from '@nestjs/common';

import { Permissions } from '../common/decorators/permissions.decorator';
import { AdminInventoryMovementsQueryDto } from './dto/admin-inventory-movements-query.dto';
import { InventoryMovementsService } from './inventory-movements.service';

/**
 * Exposes read-only administrative endpoints for inventory movement history.
 *
 * Base route:
 * /admin/inventory/movements
 *
 * Required permission:
 * inventory.read
 */
@Controller('admin/inventory/movements')
export class InventoryMovementsController {
  constructor(
    private readonly inventoryMovementsService: InventoryMovementsService,
  ) {}

  /**
   * Retrieves a filtered and paginated inventory movement history.
   *
   * Required permission: inventory.read
   *
   * @param query Pagination and movement filters.
   * @returns Paginated inventory movement records.
   */
  @Get()
  @Permissions('inventory.read')
  findPage(@Query() query: AdminInventoryMovementsQueryDto) {
    return this.inventoryMovementsService.findPage(query);
  }
}
