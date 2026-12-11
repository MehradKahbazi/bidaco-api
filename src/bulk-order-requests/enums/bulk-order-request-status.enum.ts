/**
 * Lifecycle states of a bulk order request.
 */
export enum BulkOrderRequestStatus {
  AWAITING_PAYMENT = 'AWAITING_PAYMENT',
  PAYMENT_UNDER_REVIEW = 'PAYMENT_UNDER_REVIEW',
  CONFIRMED = 'CONFIRMED',
  SHIPPED = 'SHIPPED',
  DELIVERED = 'DELIVERED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
}
