import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Defines payment evidence submitted for a bulk order request.
 *
 * Receipt files are uploaded as multipart files and their media identifiers
 * are assigned internally by the controller. Clients cannot submit media IDs.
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
   * Optional additional information about the payment.
   */
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;
}
