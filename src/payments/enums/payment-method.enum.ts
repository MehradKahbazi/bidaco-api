/**
 * Identifies how a payment is processed.
 *
 * Payment method is independent of the payment gateway provider.
 */
export enum PaymentMethod {
  /**
   * Payment is recorded and reviewed manually by an administrator.
   *
   * This method is used for the current test-payment workflow.
   */
  MANUAL = 'MANUAL',

  /**
   * Payment is processed through an integrated online payment gateway.
   */
  GATEWAY = 'GATEWAY',
}
