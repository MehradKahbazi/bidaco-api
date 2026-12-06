import { IsEnum } from 'class-validator';

import { OrderStatus } from '../enums/order-status.enum';

/**
 * Defines the target status for an administrative order transition.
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
}
