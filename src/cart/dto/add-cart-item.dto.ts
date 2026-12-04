import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/**
 * Defines the payload required to add a product variant to the cart.
 *
 * @remarks
 * The quantity represents the amount to add to the existing cart item,
 * not necessarily the final quantity after the operation.
 */
export class AddCartItemDto {
  /**
   * Identifier of the product variant to add.
   *
   * Must be a positive integer.
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  variantId!: number;

  /**
   * Quantity to add to the existing cart item.
   *
   * Must be a positive integer.
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;
}
