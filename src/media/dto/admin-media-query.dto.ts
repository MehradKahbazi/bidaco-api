import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/**
 * Defines pagination options for the administrative media library.
 *
 * The DTO uses the same page and limit conventions as other administrative
 * list endpoints. The maximum page size is capped to prevent unnecessarily
 * large database responses.
 */
export class AdminMediaQueryDto {
  /**
   * One-based page number.
   *
   * Defaults to the first page.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  /**
   * Maximum number of media records returned in one response.
   *
   * Defaults to 20 and cannot exceed 100.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  /**
   * Calculates the zero-based database offset for the requested page.
   */
  get skip(): number {
    return (this.page - 1) * this.limit;
  }
}
