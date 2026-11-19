import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/**
 * Defines the initial stock allocation of a product variant
 * to a warehouse.
 *
 * The warehouse must exist and be active when the product is created.
 * The application will create the corresponding InventoryStock and
 * InventoryMovement records within the product creation transaction.
 *
 * @class CreateVariantStockDto
 */
export class CreateVariantStockDto {
  /**
   * Identifier of the warehouse receiving the initial stock.
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  warehouseId: number;

  /**
   * Initial physical stock quantity assigned to the warehouse.
   *
   * Must be a non-negative integer. A zero quantity does not require
   * an initial stock movement.
   */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  quantity: number;
}
