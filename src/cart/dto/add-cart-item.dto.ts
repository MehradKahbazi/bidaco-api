import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/**
 * Defines the payload required to add a product variant to the cart.
 */
export class AddCartItemDto {
  /** Identifier of the product variant to add. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  variantId: number;

  /** Quantity to add to the existing cart item. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;
}
