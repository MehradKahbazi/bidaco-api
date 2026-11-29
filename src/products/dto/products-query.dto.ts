import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Supported sort orders for public product listings.
 */
export const PRODUCT_SORT_OPTIONS = [
  'newest',
  'popular',
  'rating',
  'price-asc',
  'price-desc',
] as const;

/**
 * Sort order accepted by the public products API.
 */
export type ProductSortOrder = (typeof PRODUCT_SORT_OPTIONS)[number];

/**
 * Defines query parameters for filtering, searching, sorting,
 * and paginating public product listings.
 *
 * Query-string values are transformed into their expected JavaScript
 * types before validation.
 *
 * @class ProductsQueryDto
 */
export class ProductsQueryDto {
  /**
   * The requested page number.
   *
   * Defaults to 1 when omitted.
   *
   * @example 1
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  /**
   * Maximum number of products returned per page.
   *
   * Must be an integer between 1 and 100.
   * Defaults to 20.
   *
   * @example 20
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  /**
   * Determines whether only products with available inventory
   * should be returned.
   *
   * Accepted values:
   * - true or 1: enable the stock filter.
   * - false or 0: disable the stock filter.
   *
   * Defaults to false.
   *
   * @example true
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
  inStock = false;

  /**
   * Search phrase matched against product name and descriptions.
   *
   * Leading and trailing whitespace is removed.
   * Empty strings are treated as an omitted search query.
   *
   * @example "کاغذ A4"
   */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(150)
  q?: string;

  /**
   * Minimum product price.
   *
   * The value is compared against the lowest active variant price.
   *
   * @example 100000
   */
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  minPrice?: number;

  /**
   * Maximum product price.
   *
   * The value is compared against the lowest active variant price.
   *
   * @example 500000
   */
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  maxPrice?: number;

  /**
   * Determines the order in which matching products are returned.
   *
   * Supported values:
   * - newest: newest products first.
   * - popular: featured products and products with more reviews first.
   * - rating: higher average rating first.
   * - price-asc: lowest price first.
   * - price-desc: highest price first.
   *
   * Defaults to newest.
   *
   * @example "price-asc"
   */
  @IsOptional()
  @IsIn(PRODUCT_SORT_OPTIONS)
  sort: ProductSortOrder = 'newest';
}
