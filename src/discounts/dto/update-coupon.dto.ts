import { PartialType } from '@nestjs/swagger';
import { CreateCouponDto } from './create-coupon.dto';

/**
 * Defines the optional fields accepted when updating a discount coupon.
 */
export class UpdateCouponDto extends PartialType(CreateCouponDto) {}
