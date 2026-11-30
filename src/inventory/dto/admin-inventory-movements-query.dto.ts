import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

import { PaginationDto } from '../../common/dto/pagination.dto';
import { InventoryMovementType } from '../enums/inventory-movement-type.enum';

/**
 * Defines filters and pagination parameters for administrative
 * inventory movement history.
 *
 * Date filters accept ISO date or datetime strings.
 * Date-only dateTo values include the entire specified day.
 */
export class AdminInventoryMovementsQueryDto extends PaginationDto {
  /**
   * Filters movements by warehouse identifier.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  warehouseId?: number;

  /**
   * Filters movements by product identifier.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  productId?: number;

  /**
   * Filters movements by product variant identifier.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  variantId?: number;

  /**
   * Filters movements by their business operation type.
   */
  @IsOptional()
  @IsEnum(InventoryMovementType)
  type?: InventoryMovementType;

  /**
   * Includes movements created at or after this date/time.
   */
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  /**
   * Includes movements created up to this date/time.
   *
   * When a date-only value is supplied, the entire day is included.
   */
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  /**
   * Searches movements by product variant SKU.
   */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  search?: string;
}
