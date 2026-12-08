/**
 * Defines how cart items are distributed between online and bulk checkout.
 */
export enum CheckoutPurchaseMode {
  /**
   * Keeps the existing behavior:
   * online-eligible and bulk items are separated.
   */
  SPLIT = 'SPLIT',

  /**
   * Moves every cart item into one bulk request
   * when at least one bulk item exists.
   */
  ALL_BULK = 'ALL_BULK',
}
