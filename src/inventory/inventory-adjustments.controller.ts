import { Body, Controller, Post } from '@nestjs/common';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Permissions } from '../common/decorators/permissions.decorator';
import { CreateInventoryAdjustmentDto } from './dto/create-inventory-adjustment.dto';
import { InventoryAdjustmentsService } from './inventory-adjustments.service';

/**
 * Exposes the administrative inventory adjustment endpoint.
 *
 * Base route:
 * /admin/inventory/adjustments
 *
 * Required permission:
 * inventory.update
 */
@Controller('admin/inventory/adjustments')
export class InventoryAdjustmentsController {
  constructor(
    private readonly inventoryAdjustmentsService: InventoryAdjustmentsService,
  ) {}

  /**
   * Applies a manual inventory adjustment and records its movement.
   *
   * @param dto Validated adjustment payload.
   * @param userId ID of the authenticated administrator.
   * @returns Updated stock balance and the created movement.
   */
  @Post()
  @Permissions('inventory.update')
  create(
    @Body() dto: CreateInventoryAdjustmentDto,
    @CurrentUser('sub') userId: number,
  ) {
    return this.inventoryAdjustmentsService.create(dto, userId);
  }
}
