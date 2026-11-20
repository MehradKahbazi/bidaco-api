import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

/**
 * Defines pagination and search parameters for the administrative redirect
 * listing endpoint.
 *
 * Query-string values are received as strings by default. The `Type`
 * decorator converts numeric parameters into JavaScript numbers before
 * class-validator checks their constraints.
 *
 * The DTO is designed for administrative listing only and does not affect
 * the public redirect-resolution endpoint.
 */
export class UrlRedirectQueryDto {
  /**
   * One-based page number.
   *
   * @default 1
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  /**
   * Maximum number of redirect records returned in one response.
   *
   * The upper limit prevents excessively large administrative queries.
   *
   * @default 20
   * @maximum 100
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  /**
   * Optional search term applied to both source and destination paths.
   *
   * Matching is performed using a SQL LIKE expression. An empty or
   * whitespace-only value is treated as no search filter.
   *
   * @example "old-product"
   */
  @IsOptional()
  @IsString()
  search?: string;
}
