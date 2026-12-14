/**
 * Defines the supported types of inventory movements.
 *
 * InventoryMovementType identifies the business operation represented
 * by an InventoryMovement record.
 *
 * @see InventoryMovement
 */
export enum InventoryMovementType {
  /**
   * Represents inventory received through a purchase operation.
   */
  PURCHASE = 'PURCHASE',

  /**
   * Represents inventory deducted as a result of a sale.
   */
  SALE = 'SALE',

  /**
   * Represents inventory received through a return operation.
   */
  RETURN = 'RETURN',

  /**
   * Represents a manual inventory receipt.
   */
  RECEIPT = 'RECEIPT',

  /**
   * Represents a manual inventory issue.
   */
  ISSUE = 'ISSUE',

  /**
   * Represents a manual or corrective inventory adjustment.
   */
  ADJUSTMENT = 'ADJUSTMENT',

  /**
   * Represents the reservation of available inventory.
   */
  RESERVE = 'RESERVE',

  /**
   * Represents the release of previously reserved inventory.
   */
  RELEASE = 'RELEASE',
}
