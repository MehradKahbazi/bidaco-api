import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsString,
  Matches,
  MaxLength,
  Min,
  NotEquals,
} from 'class-validator';

/**
 * Defines a manual inventory adjustment request.
 *
 * Positive deltas increase stock; negative deltas decrease stock.
 * Every accepted adjustment creates an ADJUSTMENT movement.
 */
export class CreateInventoryAdjustmentDto {
  /** Product variant receiving the adjustment. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  variantId: number;

  /** Active warehouse receiving the adjustment. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  warehouseId: number;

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
