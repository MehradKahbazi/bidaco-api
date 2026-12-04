/**
 * Lifecycle states of an individual payment attempt.
 *
 * Payment status is independent of the order fulfillment status.
 * An order can have multiple payment attempts, each with its
 * own payment lifecycle.
 */
export enum PaymentStatus {
  /**
   * Payment has been created but has not been completed or rejected.
   */
  PENDING = 'PENDING',

  /**
   * Payment has been successfully verified.
   */
  SUCCESS = 'SUCCESS',

  /**
   * Payment attempt has failed or was not successfully verified.
   */
  FAILED = 'FAILED',

  /**
   * A previously successful payment has been refunded.
   */
  REFUNDED = 'REFUNDED',
}
