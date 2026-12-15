import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

import { PaginationDto } from '../../common/dto/pagination.dto';

export const INVENTORY_RECONCILIATION_STATUSES = [
  'CONSISTENT',
  'CHAIN_MISMATCH',
  'CURRENT_STOCK_MISMATCH',
  'RESERVED_STOCK_MISMATCH',
  'INVALID_MOVEMENT',
  'INCOMPLETE_HISTORY',
  'MISSING_STOCK',
  'DELETED_MOVEMENT',
  'DELETED_STOCK',
] as const;

export type InventoryReconciliationStatus =
  (typeof INVENTORY_RECONCILIATION_STATUSES)[number];

/**
 * Defines filters and pagination parameters for inventory reconciliation.
 */
export class AdminInventoryReconciliationQueryDto extends PaginationDto {
  /**
   * Filters reconciliation records by warehouse identifier.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  warehouseId?: number;

  /**
   * Filters reconciliation records by product identifier.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  productId?: number;

  /**
   * Filters reconciliation records by product variant identifier.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  variantId?: number;

  /**
   * Filters reconciliation records by their primary status.
   */
  @IsOptional()
  @IsIn(INVENTORY_RECONCILIATION_STATUSES)
  status?: InventoryReconciliationStatus;

  /**
   * Searches by product name or variant SKU.
   */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  search?: string;
}
