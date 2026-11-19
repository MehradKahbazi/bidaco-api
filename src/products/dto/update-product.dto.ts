import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { ProductStatus } from '../enums/product-status.enum';
import { UpdateProductVariantDto } from './update-product-variant.dto';
import { CreateProductMediaDto } from './create-product-media.dto';
import { CreateProductSpecificationDto } from './create-product-specification.dto';

/**
 * Defines the optional changes applied to an existing product.
 *
 * Product information and its associated variants, media, categories,
 * and specifications can be updated through this DTO.
 *
 * For collection fields:
 * - Omitted: preserve existing records.
 * - Empty array: remove existing removable records.
 * - Non-empty array: synchronize the collection with the submitted data.
 *
 * Variant removal must respect existing order and inventory history.
 * Stock changes must be submitted through quantity deltas.
 *
 * @class UpdateProductDto
 */
export class UpdateProductDto {
  /**
   * Updated display name of the product.
   */
  @IsOptional()
  @IsString()
  @MaxLength(250)
  name?: string;

  /**
   * Updated URL-friendly identifier.
   *
   * When omitted, the existing slug remains unchanged.
   */
  @IsOptional()
  @IsString()
  @MaxLength(270)
  slug?: string;

  /**
   * Updated full product description.
   *
   * Explicit null clears the description.
   */
  @IsOptional()
  @IsString()
  description?: string | null;

  /**
   * Updated short product description.
   *
   * Explicit null clears the short description.
   */
  @IsOptional()
  @IsString()
  shortDescription?: string | null;

  /**
   * Updated publication status of the product.
   */
  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  /**
   * Updated featured state of the product.
   */
  @IsOptional()
  @IsBoolean()
  featured?: boolean;

  /**
   * Updated primary category identifier.
   *
   * Use null to remove the primary category.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  primaryCategoryId?: number | null;

  /**
   * Updated category assignments.
   *
   * Omitted means existing category assignments remain unchanged.
   * An empty array removes all category assignments.
   */
  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  categoryIds?: number[];

  /**
   * Updated brand identifier.
   *
   * Use null to remove the current brand.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  brandId?: number | null;

  /**
   * Variant changes for this product.
   *
   * Existing variants are identified by ID. Variants without an ID
   * are treated as new variants.
   *
   * Omitted means no variant changes. An empty array requests removal
   * or deactivation according to the variant's historical references.
   */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UpdateProductVariantDto)
  variants?: UpdateProductVariantDto[];

  /**
   * Updated product media assignments.
   *
   * Omitted means existing media assignments remain unchanged.
   * An empty array removes all removable media assignments.
   */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateProductMediaDto)
  media?: CreateProductMediaDto[];

  /**
   * Updated product-level specifications.
   *
   * Omitted means existing specifications remain unchanged.
   * An empty array removes all existing specifications.
   */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateProductSpecificationDto)
  specifications?: CreateProductSpecificationDto[];
}
