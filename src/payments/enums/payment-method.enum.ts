/**
 * Describes how a payment is processed.
 *
 * MANUAL is retained for compatibility with existing records.
 * Bulk order payments are handled independently by the Bulk Orders module.
 *
 * @enum PaymentMethod
 */
export enum PaymentMethod {
  MANUAL = 'MANUAL',
  GATEWAY = 'GATEWAY',
}
