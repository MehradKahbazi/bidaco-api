/**
 * Defines the supported types of inventory movements.
 *
 * InventoryMovementType identifies the business operation represented
 * by an InventoryMovement record.
 *
 * @see InventoryMovement
 */
export enum InventoryMovementType {
  /** Inventory received through a purchase operation. */
  PURCHASE = 'PURCHASE',

  /** Inventory deducted as a result of a sale. */
  SALE = 'SALE',

  /** Inventory received through a return operation. */
  RETURN = 'RETURN',

  /** Inventory received through a manual receipt. */
  RECEIPT = 'RECEIPT',

  /** Inventory deducted through a manual issue. */
  ISSUE = 'ISSUE',

  /** Manual or corrective inventory adjustment. */
  ADJUSTMENT = 'ADJUSTMENT',

  /** Reservation of available inventory. */
  RESERVE = 'RESERVE',

  /** Release of previously reserved inventory. */
  RELEASE = 'RELEASE',
}
