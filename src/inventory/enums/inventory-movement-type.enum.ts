/**
 * Defines the supported types of inventory movements.
 *
 * InventoryMovementType identifies the business operation represented
 * by an InventoryMovement record.
 *
 * Each movement is associated with a product variant and a warehouse
 * and records the quantity affected by the operation.
 *
 * The enum values are persisted as strings in the database and are used
 * to distinguish different inventory operations.
 *
 * Important:
 * This enum only identifies the type of an operation. It does not
 * implement the inventory calculation itself. The application service
 * responsible for processing a movement must determine how the operation
 * affects total stock and reserved stock.
 *
 * Supported movement types:
 *
 * - PURCHASE: Records inventory received through a purchase or procurement
 *   operation.
 * - SALE: Records inventory deducted as a result of a sale.
 * - RETURN: Records inventory received through a return operation.
 * - ADJUSTMENT: Records a manual or corrective inventory adjustment.
 * - RESERVE: Records the reservation of available inventory for an operation.
 * - RELEASE: Records the release of previously reserved inventory.
 *
 * @see InventoryMovement
 */
export enum InventoryMovementType {
  /**
   * Represents inventory received through a purchase operation.
   *
   * Typically used when purchased goods are received and added to
   * a warehouse's inventory.
   */
  PURCHASE = 'PURCHASE',

  /**
   * Represents inventory deducted as a result of a sale.
   *
   * Used to record stock leaving inventory due to a completed
   * sales-related operation.
   */
  SALE = 'SALE',

  /**
   * Represents inventory received through a return operation.
   *
   * Used when returned goods are accepted back into inventory.
   */
  RETURN = 'RETURN',

  /**
   * Represents a manual or corrective inventory adjustment.
   *
   * Used to record inventory corrections that are not directly represented
   * by a purchase, sale, return, reservation, or reservation release.
   *
   * The direction and resulting stock quantity are determined by the
   * operation that creates the movement.
   */
  ADJUSTMENT = 'ADJUSTMENT',

  /**
   * Represents the reservation of available inventory.
   *
   * Used when a quantity is allocated to an operation, such as an order,
   * without necessarily reducing the total physical stock immediately.
   *
   * Reservation processing should also maintain the reserved quantity
   * recorded in the corresponding InventoryStock entity.
   */
  RESERVE = 'RESERVE',

  /**
   * Represents the release of previously reserved inventory.
   *
   * Used when an existing reservation is cancelled, reduced, or otherwise
   * released back into available inventory.
   *
   * Reservation release processing should also update the reserved
   * quantity recorded in the corresponding InventoryStock entity.
   */
  RELEASE = 'RELEASE',
}
