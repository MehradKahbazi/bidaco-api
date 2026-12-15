/**
 * Defines the purchase types eligible for a coupon.
 */
export enum CouponApplicability {
  /** Coupon applies only to regular online purchases. */
  RETAIL = 'RETAIL',

  /** Coupon applies only to bulk purchases. */
  BULK = 'BULK',

  /** Coupon applies to both regular and bulk purchases. */
  BOTH = 'BOTH',
}
