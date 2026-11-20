import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

import { CreateProductBundleItemDto } from './create-product-bundle.dto';

/**
 * Defines the mutable fields of an existing fixed product bundle.
 *
 * Omitted properties remain unchanged. When the items property is supplied,
 * it replaces the complete existing bundle composition.
 *
 * @class UpdateProductBundleDto
 */
export class UpdateProductBundleDto {
  /**
   * Updated human-readable bundle name.
   *
   * @example "Updated Drawing Starter Pack"
   */
  @IsOptional()
  @IsString()
  @MaxLength(250)
  name?: string;

  /**
   * Updated unique URL-friendly bundle identifier.
   *
   * @example "updated-drawing-starter-pack"
   */
  @IsOptional()
  @IsString()
  @MaxLength(270)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug must contain lowercase letters, numbers, and hyphens.',
  })
  slug?: string;

  /**
   * Updated optional bundle description.
   *
   * An explicit null clears the current description.
   */
  @IsOptional()
  @IsString()
  description?: string | null;

  /**
   * Updated fixed selling price.
   *
   * The value must be a non-negative integer string with at most
   * fifteen digits, matching the decimal(15,0) database column.
   *
   * @example "475000"
   */
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,15}$/, {
    message: 'price must be a non-negative integer string.',
  })
  price?: string;

  /**
   * Updated activation state of the bundle.
   */
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  /**
   * Replacement fixed composition.
   *
   * When omitted, existing items are preserved. When supplied,
   * at least one item is required and all existing items are replaced.
   */
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateProductBundleItemDto)
  items?: CreateProductBundleItemDto[];
}
