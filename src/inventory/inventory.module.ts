import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { InventoryMovement } from './entities/inventory-movement.entity';
import { InventoryStock } from './entities/inventory-stock.entity';
import { Warehouse } from './entities/warehouse.entity';

import { InventoryAdjustmentsController } from './inventory-adjustments.controller';
import { InventoryAdjustmentsService } from './inventory-adjustments.service';

import { InventoryMovementsController } from './inventory-movements.controller';
import { InventoryMovementsService } from './inventory-movements.service';

import { InventoryStocksController } from './inventory-stocks.controller';
import { InventoryStocksService } from './inventory-stocks.service';

import { WarehousesController } from './warehouses.controller';
import { WarehousesService } from './warehouses.service';

/**
 * Registers inventory persistence dependencies and administrative APIs.
 *
 * Provides warehouse management, current stock queries, movement history,
 * and transactional manual inventory adjustments.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Warehouse, InventoryStock, InventoryMovement]),
  ],
  controllers: [
    WarehousesController,
    InventoryAdjustmentsController,
    InventoryMovementsController,
    InventoryStocksController,
  ],
  providers: [
    WarehousesService,
    InventoryAdjustmentsService,
    InventoryMovementsService,
    InventoryStocksService,
  ],
  exports: [
    WarehousesService,
    InventoryAdjustmentsService,
    InventoryMovementsService,
    InventoryStocksService,
  ],
})
export class InventoryModule {}
