/**
 * Payment gateways supported by the application.
 *
 * Each value identifies a gateway integration that can be used
 * to initialize and verify online payments.
 */
export enum PaymentGateway {
  /**
   * ZarinPal payment gateway.
   */
  ZARINPAL = 'ZARINPAL',

  /**
   * IDPay payment gateway.
   */
  IDPAY = 'IDPAY',
}
