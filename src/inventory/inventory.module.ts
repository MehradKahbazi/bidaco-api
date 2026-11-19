import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { InventoryMovement } from './entities/inventory-movement.entity';
import { InventoryStock } from './entities/inventory-stock.entity';
import { Warehouse } from './entities/warehouse.entity';
import { WarehousesController } from './warehouses.controller';
import { WarehousesService } from './warehouses.service';

/**
 * Registers the inventory domain's persistence dependencies and
 * administrative warehouse management API.
 *
 * This module currently provides the warehouse administration endpoints.
 * It also registers the stock and movement entities because warehouse
 * deletion rules require checking whether either entity references
 * the target warehouse.
 *
 * TypeOrmModule.forFeature makes the listed repositories available for
 * dependency injection within this module.
 *
 * WarehousesService is exported so that other modules, such as product
 * administration, can reuse warehouse lookup and management operations
 * without duplicating the same business logic.
 *
 * Registered entities:
 *
 * - Warehouse: Defines warehouse identity and activation status.
 * - InventoryStock: Stores the quantity of each product variant in a warehouse.
 * - InventoryMovement: Stores the history of inventory changes.
 *
 * Registered controller:
 *
 * - WarehousesController: Exposes permission-protected administrative
 *   endpoints for warehouse management.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Warehouse, InventoryStock, InventoryMovement]),
  ],
  controllers: [WarehousesController],
  providers: [WarehousesService],
  exports: [WarehousesService],
})
export class InventoryModule {}
