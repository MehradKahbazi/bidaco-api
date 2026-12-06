import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

import { OrderStatus } from '../enums/order-status.enum';

/**
 * Defines pagination, search, and filtering parameters for admin orders.
 *
 * @class AdminOrdersQueryDto
 */
export class AdminOrdersQueryDto {
  /**
   * Requested page number.
   *
   * @remarks Defaults to page 1.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  /**
   * Maximum number of orders returned per page.
   *
   * @remarks Defaults to 20 and is limited to 100.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  /**
   * Searches by order number, order ID, or customer information.
   */
  @IsOptional()
  @IsString()
  search?: string;

  /**
   * Filters orders by their current status.
   */
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  /**
   * Includes orders created at or after this date and time.
   */
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  /**
   * Includes orders created at or before this date and time.
   */
  @IsOptional()
  @IsDateString()
  toDate?: string;
}
