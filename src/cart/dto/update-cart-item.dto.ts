import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/**
 * Defines the payload required to update a cart item's quantity.
 */
export class UpdateCartItemDto {
  /** New total quantity of the cart item. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;
}
