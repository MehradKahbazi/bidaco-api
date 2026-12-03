import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/**
 * Defines one product variant and its requested quantity
 * within a bulk order request.
 */
export class CreateBulkOrderRequestItemDto {
  /** Identifier of the product variant. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  variantId: number;

  /** Requested quantity of the selected variant. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;
}
