import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

import { PaginationDto } from '../../common/dto/pagination.dto';

/**
 * Defines filters and pagination parameters for the administrative
 * inventory stock listing.
 */
export class AdminInventoryStocksQueryDto extends PaginationDto {
  /**
   * Filters stock records by warehouse identifier.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  warehouseId?: number;

  /**
   * Filters stock records by product identifier.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  productId?: number;

  /**
   * Filters stock records by product variant identifier.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  variantId?: number;

  /**
   * Searches stock records by product variant SKU.
   */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  search?: string;
}
