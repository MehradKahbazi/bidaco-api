import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Defines shipment information submitted by an administrator.
 */
export class ShipBulkOrderRequestDto {
  /**
   * Optional carrier tracking number.
   *
   * @remarks
   * The value is trimmed before being persisted.
   */
  @IsOptional()
  @IsString()
  @MaxLength(150)
  trackingNumber?: string | null;
}
