import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Describes one fixed variant entry included in a product bundle.
 *
 * The selected variant is fixed by the administrator. Customers cannot
 * replace or customize bundle contents in the current implementation.
 *
 * @class CreateProductBundleItemDto
 */
export class CreateProductBundleItemDto {
  /**
   * Identifier of the active product variant included in the bundle.
   *
   * The variant and its parent product must both be active.
   *
   * @example 101
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  variantId: number;

  /**
   * Number of units of this variant included in one bundle.
   *
   * Must be a positive integer.
   *
   * @example 2
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;
}

/**
 * Defines the payload for creating a fixed-price product bundle.
 *
 * Bundle type is intentionally not accepted from the client. All bundles
 * created through this API use ProductBundleType.FIXED until customer-
 * configurable bundle composition is introduced in a future phase.
 *
 * @class CreateProductBundleDto
 */
export class CreateProductBundleDto {
  /**
   * Human-readable bundle name.
   *
   * @example "Drawing Starter Pack"
   */
  @IsString()
  @MaxLength(250)
  name: string;

  /**
   * Unique URL-friendly bundle identifier.
   *
   * Slugs must contain lowercase Latin letters, digits, and hyphens.
   *
   * @example "drawing-starter-pack"
   */
  @IsString()
  @MaxLength(270)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug must contain lowercase letters, numbers, and hyphens.',
  })
  slug: string;

  /**
   * Optional description of the bundle and its contents.
   *
   * @example "A starter set for drawing and sketching."
   */
  @IsOptional()
  @IsString()
  description?: string | null;

  /**
   * Fixed selling price of the complete bundle.
   *
   * The value is represented as an integer string to match the database
   * decimal(15,0) column and avoid floating-point precision loss.
   *
   * @example "450000"
   */
  @IsString()
  @Matches(/^\d{1,15}$/, {
    message: 'price must be a non-negative integer string.',
  })
  price: string;

  /**
   * Indicates whether the bundle should be active after creation.
   *
   * Defaults to true.
   */
  @IsOptional()
  @IsBoolean()
  active = true;

  /**
   * Fixed variant composition of the bundle.
   *
   * At least one item is required. A variant may appear only once;
   * use quantity to represent multiple units of the same variant.
   */
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateProductBundleItemDto)
  items: CreateProductBundleItemDto[];
}
