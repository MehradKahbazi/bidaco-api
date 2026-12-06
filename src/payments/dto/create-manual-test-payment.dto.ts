import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Defines optional information for creating an internal manual test payment.
 *
 * The payment amount is always derived from the associated order.
 */
export class CreateManualTestPaymentDto {
  /**
   * Optional administrative note describing the test payment.
   */
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
