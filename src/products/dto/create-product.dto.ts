import { Type } from 'class-transformer';
import {
  ArrayMinSize,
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
import { CreateProductVariantDto } from './create-product-variant.dto';
import { CreateProductMediaDto } from './create-product-media.dto';
import { CreateProductSpecificationDto } from './create-product-specification.dto';

/**
 * Defines the complete payload required to create a product.
 *
 * Product creation supports the product's basic information, category
 * assignments, brand, variants, media, and product-level specifications.
 *
 * At least one variant is required. Nested variant data can include
 * attribute values and initial stock allocations.
 *
 * All related database records should be created within one transaction
 * to prevent partially created products.
 *
 * @class CreateProductDto
 */
export class CreateProductDto {
  /**
   * Display name of the product.
   */
  @IsString()
  @MaxLength(250)
  name: string;

  /**
   * Optional URL-friendly identifier.
   *
   * When omitted, the application generates a slug from the product name.
   * The resulting slug must be unique.
   */
  @IsOptional()
  @IsString()
  @MaxLength(270)
  slug?: string;

  /**
   * Optional full product description.
   */
  @IsOptional()
  @IsString()
  description?: string | null;

  /**
   * Optional short description used in compact product previews.
   */
  @IsOptional()
  @IsString()
  shortDescription?: string | null;

  /**
   * Publication status of the product.
   *
   * Defaults to DRAFT when omitted.
   */
  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  /**
   * Indicates whether the product should be featured.
   *
   * Defaults to false.
   */
  @IsOptional()
  @IsBoolean()
  featured?: boolean;

  /**
   * Optional identifier of the primary category.
   *
   * The category must exist and be valid for product assignment.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  primaryCategoryId?: number | null;

  /**
   * Identifiers of all categories associated with the product.
   *
   * The primary category may also be included in this array.
   */
  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  categoryIds?: number[];

  /**
   * Optional identifier of the product's brand.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  brandId?: number | null;

  /**
   * Variants belonging to the new product.
   *
   * At least one variant is required. If no variant is marked as default,
   * the application will mark the first variant as the default variant.
   */
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateProductVariantDto)
  variants: CreateProductVariantDto[];

  /**
   * Optional media assets associated with the product.
   *
   * Each item references an existing Media record.
   */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateProductMediaDto)
  media?: CreateProductMediaDto[];

  /**
   * Optional product-level specifications.
   *
   * Each specification references an existing PRODUCT-scoped attribute.
   */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateProductSpecificationDto)
  specifications?: CreateProductSpecificationDto[];
}
