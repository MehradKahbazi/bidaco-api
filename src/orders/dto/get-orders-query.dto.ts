import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';

import { OrderStatus } from '../enums/order-status.enum';

/**
 * Defines pagination and filtering options for customer order history.
 */
export class GetOrdersQueryDto {
  /**
   * Requested page number.
   *
   * @remarks
   * Defaults to the first page.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  /**
   * Maximum number of orders returned per page.
   *
   * @remarks
   * Defaults to 10 and cannot exceed 50.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 10;

  /**
   * Optional order status filter.
   */
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;
}
