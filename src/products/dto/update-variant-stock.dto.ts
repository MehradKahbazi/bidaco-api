import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/**
 * Defines a stock adjustment for an existing product variant.
 *
 * The adjustment is applied to the current physical stock quantity
 * of the specified warehouse. It must be recorded as an
 * InventoryMovement of type ADJUSTMENT.
 *
 * A negative adjustment must never reduce physical stock below
 * the reserved quantity.
 *
 * @class UpdateVariantStockDto
 */
export class UpdateVariantStockDto {
  /**
   * Identifier of the warehouse where stock should be adjusted.
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  warehouseId: number;

  /**
   * Signed quantity adjustment.
   *
   * Positive values increase stock and negative values decrease it.
   * Zero represents no stock change and should be ignored by the service.
   *
   * @example 5
   * @example -2
   */
  @Type(() => Number)
  @IsInt()
  quantityDelta: number;
}
