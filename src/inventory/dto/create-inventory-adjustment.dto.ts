import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsString,
  Matches,
  MaxLength,
  Min,
  NotEquals,
} from 'class-validator';

import { InventoryMovementType } from '../enums/inventory-movement-type.enum';

/**
 * Defines a manual inventory movement request.
 *
 * Only manual receipt, issue, and adjustment operations are accepted.
 */
export class CreateInventoryAdjustmentDto {
  /** Product variant receiving the movement. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  variantId: number;

  /** Active warehouse receiving the movement. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  warehouseId: number;

  /** Type of the manual inventory movement. */
  @IsIn([
    InventoryMovementType.RECEIPT,
    InventoryMovementType.ISSUE,
    InventoryMovementType.ADJUSTMENT,
  ])
  movementType: InventoryMovementType;

  /** Signed quantity change; zero is not allowed. */
  @Type(() => Number)
  @IsInt()
  @NotEquals(0)
  quantityDelta: number;

  /** Required explanation retained in movement history. */
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  reason: string;
}
