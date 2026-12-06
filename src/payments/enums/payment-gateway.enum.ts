/**
 * Supported payment gateways.
 *
 * TEST is used only by the initial production preparation flow
 * while a real payment gateway has not yet been integrated.
 *
 * @enum PaymentGateway
 */
export enum PaymentGateway {
  ZARINPAL = 'ZARINPAL',
  IDPAY = 'IDPAY',
  TEST = 'TEST',
}
