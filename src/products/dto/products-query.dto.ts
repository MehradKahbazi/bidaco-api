import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

/**
 * Defines query parameters for filtering and paginating public product listings.
 *
 * This DTO is intended to be used by public product listing endpoints.
 * It supports page-based pagination and an optional filter that restricts
 * results to products with available inventory.
 *
 * Query-string values are transformed into their expected JavaScript types
 * before validation.
 *
 * @class ProductsQueryDto
 */
export class ProductsQueryDto {
  /**
   * The requested page number.
   *
   * The value is converted to a number before validation.
   * It must be an integer greater than or equal to 1.
   *
   * Defaults to 1 when the parameter is omitted.
   *
   * @example 1
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  /**
   * The maximum number of products returned per page.
   *
   * The value is converted to a number before validation.
   * It must be an integer between 1 and 100, inclusive.
   *
   * Defaults to 20 when the parameter is omitted.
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
   * Determines whether the listing should include only products
   * with available stock.
   *
   * Accepted query-string representations are:
   * - `true` or `1`: enables the stock filter.
   * - `false` or `0`: disables the stock filter.
   *
   * The Transform decorator converts these representations into boolean
   * values before IsBoolean validation.
   *
   * When omitted, the value defaults to false, so products without
   * available stock are not excluded by this filter.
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
}
