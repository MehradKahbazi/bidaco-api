/**
 * Defines the lifecycle states of a coupon usage reservation.
 */
export enum CouponUsageStatus {
  /** Coupon usage is reserved for a pending order. */
  RESERVED = 'RESERVED',

  /** Coupon usage has been finalized after successful order confirmation. */
  CONSUMED = 'CONSUMED',

  /** Coupon reservation was released after order cancellation. */
  RELEASED = 'RELEASED',
}
