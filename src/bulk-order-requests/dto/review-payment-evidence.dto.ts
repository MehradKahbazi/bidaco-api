import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

import { PaymentEvidenceStatus } from '../enums/payment-evidence-status.enum';

/**
 * Defines the administrator's review decision for payment evidence.
 *
 * @remarks
 * Only VERIFIED and REJECTED are valid review decisions.
 * PENDING is assigned automatically when evidence is submitted.
 */
export class ReviewPaymentEvidenceDto {
  /**
   * Final review decision for the submitted payment evidence.
   *
   * @remarks
   * VERIFIED accepts the evidence, while REJECTED declines it.
   */
  @IsIn([PaymentEvidenceStatus.VERIFIED, PaymentEvidenceStatus.REJECTED])
  status: PaymentEvidenceStatus.VERIFIED | PaymentEvidenceStatus.REJECTED;

  /**
   * Optional explanation accompanying the review decision.
   *
   * @remarks
   * Recommended when rejecting payment evidence.
   */
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reviewNote?: string;
}
