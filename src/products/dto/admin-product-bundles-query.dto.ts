import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

/**
 * Defines pagination and filtering options for the administrative
 * product bundle listing endpoint.
 *
 * @class AdminProductBundlesQueryDto
 */
export class AdminProductBundlesQueryDto {
  /**
   * One-based page number.
   *
   * @default 1
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  /**
   * Maximum number of bundles returned in one page.
   *
   * Values are restricted to a maximum of 100.
   *
   * @default 20
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  /**
   * Optional case-insensitive search term applied to bundle name and slug.
   */
  @IsOptional()
  @IsString()
  search?: string;

  /**
   * Optional activation-state filter.
   *
   * Query-string values "true" and "false" are converted to booleans.
   */
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean()
  active?: boolean;
}
