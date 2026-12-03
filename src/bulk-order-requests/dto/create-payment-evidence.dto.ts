import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

/**
 * Defines the payment evidence submitted for a bulk order request.
 *
 * Customers and administrators can provide a payment tracking number,
 * a receipt image, or both as supporting payment information.
 */
export class CreatePaymentEvidenceDto {
  /**
   * Payment tracking number provided by the payment recipient.
   *
   * @remarks
   * Optional when a receipt image is provided.
   */
  @IsOptional()
  @IsString()
  @MaxLength(150)
  trackingNumber?: string;

  /**
   * Identifier of the uploaded receipt image.
   *
   * @remarks
   * References an existing Media record.
   * The media record must be validated before saving the evidence.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  receiptMediaId?: number;

  /**
   * Optional additional information about the payment.
   *
   * @remarks
   * Can contain payment details or explanatory information
   * submitted alongside the tracking number or receipt image.
   */
  @IsOptional()
  @IsString()
  description?: string;
}
