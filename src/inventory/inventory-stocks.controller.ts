import { Controller, Get, Query } from '@nestjs/common';

import { Permissions } from '../common/decorators/permissions.decorator';
import { AdminInventoryStocksQueryDto } from './dto/admin-inventory-stocks-query.dto';
import { InventoryStocksService } from './inventory-stocks.service';

/**
 * Exposes read-only administrative endpoints for current inventory balances.
 *
 * Base route:
 * /admin/inventory/stocks
 *
 * Required permission:
 * inventory.read
 */
@Controller('admin/inventory/stocks')
export class InventoryStocksController {
  constructor(
    private readonly inventoryStocksService: InventoryStocksService,
  ) {}

  /**
   * Retrieves filtered and paginated current inventory balances.
   *
   * Required permission: inventory.read
   *
   * @param query Stock filters and pagination parameters.
   * @returns Current stock records and aggregate quantity totals.
   */
  @Get()
  @Permissions('inventory.read')
  findPage(@Query() query: AdminInventoryStocksQueryDto) {
    return this.inventoryStocksService.findPage(query);
  }
}
