import { Controller, Get, Query } from '@nestjs/common';

import { Permissions } from '../common/decorators/permissions.decorator';
import { AdminInventoryReconciliationQueryDto } from './dto/admin-inventory-reconciliation-query.dto';
import { InventoryReconciliationService } from './inventory-reconciliation.service';

/**
 * Exposes read-only administrative inventory reconciliation reports.
 *
 * Base route:
 * /admin/inventory/reconciliation
 *
 * Required permission:
 * inventory.read
 */
@Controller('admin/inventory/reconciliation')
export class InventoryReconciliationController {
  constructor(
    private readonly inventoryReconciliationService: InventoryReconciliationService,
  ) {}

  /**
   * Retrieves reconciliation results for current stock and movement history.
   *
   * Required permission: inventory.read
   *
   * @param query Reconciliation filters and pagination parameters.
   * @returns Reconciliation records, issue totals and pagination metadata.
   */
  @Get()
  @Permissions('inventory.read')
  findPage(@Query() query: AdminInventoryReconciliationQueryDto) {
    return this.inventoryReconciliationService.findPage(query);
  }
}
