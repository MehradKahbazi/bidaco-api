import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

import { OrderStatus } from '../enums/order-status.enum';

/**
 * Defines the target status and optional shipment details for an
 * administrative order transition.
 *
 * Cancellation is handled by a separate endpoint because it must
 * release the inventory reserved for the order.
 *
 * @class UpdateAdminOrderStatusDto
 */
export class UpdateAdminOrderStatusDto {
  /**
   * Requested next order status.
   */
  @IsEnum(OrderStatus)
  status!: OrderStatus;

  /**
   * Optional carrier tracking number supplied when dispatching the order.
   *
   * The value is trimmed before validation. Empty values are treated
   * as omitted so shipping methods without tracking support remain valid.
   */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(150)
  trackingNumber?: string;
}
