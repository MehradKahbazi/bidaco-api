import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

import { CouponType } from '../enums/coupon-type.enum';

/**
 * Defines pagination and filtering parameters for administrative coupons.
 */
export class AdminCouponsQueryDto {
  /** Requested page number. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  /** Maximum number of coupons returned per page. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  /** Optional search term matched against coupon codes. */
  @IsOptional()
  @IsString()
  search?: string;

  /** Optional coupon type filter. */
  @IsOptional()
  @IsEnum(CouponType)
  type?: CouponType;

  /** Optional active-state filter. */
  @IsOptional()
  @Transform(({ value }) => {
    if (value === true || value === 'true' || value === '1') {
      return true;
    }

    if (value === false || value === 'false' || value === '0') {
      return false;
    }

    return value;
  })
  @IsBoolean()
  active?: boolean;
}
