import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/**
 * Defines the payload required to update an existing cart item's quantity.
 *
 * @remarks
 * Unlike AddCartItemDto, the quantity in this DTO represents
 * the new total quantity, not an increment.
 */
export class UpdateCartItemDto {
  /**
   * New total quantity of the cart item.
   *
   * Must be a positive integer.
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;
}
