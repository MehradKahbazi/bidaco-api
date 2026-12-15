import { Transform } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

/**
 * Defines the payload used to validate a coupon during checkout.
 */
export class ValidateCouponDto {
  /**
   * Normalizes the supplied coupon code before validation.
   *
   * @param value - Incoming coupon code.
   * @returns Trimmed uppercase coupon code.
   */
  private static normalizeCode(value: unknown): unknown {
    return typeof value === 'string' ? value.trim().toUpperCase() : value;
  }

  /** Coupon code entered by the customer. */
  @Transform(({ value }) => ValidateCouponDto.normalizeCode(value))
  @IsString()
  @MaxLength(80)
  @Matches(/^[A-Z0-9_-]+$/)
  code: string;

  /** Checkout purchase distribution mode. */
  @IsOptional()
  @IsIn(['SPLIT', 'ALL_BULK'])
  purchaseMode?: 'SPLIT' | 'ALL_BULK';
}
