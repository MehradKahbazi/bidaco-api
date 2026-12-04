/**
 * Defines the fulfillment lifecycle states of a customer order.
 *
 * @remarks
 * These states represent the order's operational progress.
 * Payment transaction states are maintained independently
 * by the Payments module.
 */
export enum OrderStatus {
  /**
   * Order has been created and is awaiting the next processing step.
   */
  PENDING = 'PENDING',

  /**
   * Order has been confirmed and accepted for fulfillment.
   */
  CONFIRMED = 'CONFIRMED',

  /**
   * Order is being prepared for fulfillment.
   */
  PROCESSING = 'PROCESSING',

  /**
   * Order items have been packed and are ready for dispatch.
   */
  PACKED = 'PACKED',

  /**
   * Order has been handed over for delivery.
   */
  SHIPPED = 'SHIPPED',

  /**
   * Order has been successfully delivered to the customer.
   */
  DELIVERED = 'DELIVERED',

  /**
   * Order has been canceled.
   */
  CANCELED = 'CANCELED',
}
