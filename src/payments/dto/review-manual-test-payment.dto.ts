import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

import { PaymentStatus } from '../enums/payment-status.enum';

/**
 * Defines the result of an administrator's manual test payment review.
 *
 * Manual review can only approve or reject a pending payment.
 * Refunds are handled by a separate payment operation.
 */
export class ReviewManualTestPaymentDto {
  /**
   * Requested review result.
   */
  @IsIn([PaymentStatus.SUCCESS, PaymentStatus.FAILED])
  status!: PaymentStatus.SUCCESS | PaymentStatus.FAILED;

  /**
   * Optional administrative review note.
   */
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}
