import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

import { ProductStatus } from '../enums/product-status.enum';

/**
 * Defines filtering and pagination parameters for the admin product listing.
 *
 * Unlike the public product query DTO, this DTO allows administrators
 * to filter products by publication status and search by name or slug.
 *
 * @class AdminProductsQueryDto
 */
export class AdminProductsQueryDto {
  /**
   * Requested page number.
   *
   * Defaults to 1 and must be a positive integer.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  /**
   * Maximum number of products returned per page.
   *
   * Defaults to 20 and is limited to 100.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  /**
   * Optional search term matched against product name or slug.
   */
  @IsOptional()
  @IsString()
  search?: string;

  /**
   * Optional publication status filter.
   */
  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  /**
   * Optional filter for featured products.
   *
   * Accepts true, false, 1, or 0 as query-string values.
   */
  @IsOptional()
  @Transform(({ value }) => {
    if (value === true || value === 'true' || value === '1') {
      return true;
    }

    if (value === false || value === 'false' || value === '0') {
      return false;
    }

    return value;
  })
  @IsBoolean()
  featured?: boolean;

  /**
   * Optional filter for products with at least one active variant.
   *
   * This filter does not imply that the product has available stock.
   */
  @IsOptional()
  @Transform(({ value }) => {
    if (value === true || value === 'true' || value === '1') {
      return true;
    }

    if (value === false || value === 'false' || value === '0') {
      return false;
    }

    return value;
  })
  @IsBoolean()
  hasActiveVariant?: boolean;
}
