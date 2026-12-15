import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

import { CouponType } from '../enums/coupon-type.enum';
import { CouponApplicability } from '../enums/coupon-applicability.enum';

/**
 * Normalizes coupon codes before validation and persistence.
 *
 * @param value - Incoming coupon code.
 * @returns Trimmed uppercase code.
 */
function normalizeCouponCode(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

/**
 * Defines the payload required to create a discount coupon.
 */
export class CreateCouponDto {
  /** Unique customer-facing coupon code. */
  @Transform(({ value }) => normalizeCouponCode(value))
  @IsString()
  @MaxLength(80)
  @Matches(/^[A-Z0-9_-]+$/)
  code: string;

  /** Discount calculation strategy. */
  @IsEnum(CouponType)
  type: CouponType;

  /** Purchase types eligible for this coupon. */
  @IsOptional()
  @IsEnum(CouponApplicability)
  applicability?: CouponApplicability;

  /** Percentage value or fixed discount amount. */
  @IsString()
  @Matches(/^\d{1,15}$/)
  value: string;

  /** Minimum combined checkout subtotal required to use the coupon. */
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,15}$/)
  minOrderAmount?: string | null;

  /** Maximum discount amount allowed for percentage coupons. */
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,15}$/)
  maxDiscountAmount?: string | null;

  /** Maximum number of times this coupon can be used globally. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  usageLimit?: number | null;

  /** Maximum number of times one customer can use this coupon. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  perUserLimit?: number | null;

  /** Date and time when the coupon becomes valid. */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startsAt?: Date | null;

  /** Date and time when the coupon expires. */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  expiresAt?: Date | null;

  /** Determines whether customers can use this coupon. */
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  /** Product identifiers eligible for this coupon. */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  productIds?: number[];

  /** Category identifiers eligible for this coupon. */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  categoryIds?: number[];
}
