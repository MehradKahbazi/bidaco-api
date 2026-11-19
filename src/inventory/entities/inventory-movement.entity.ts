import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities';
import { ProductVariant } from '../../products/entities/product-variant.entity';
import { InventoryMovementType } from '../enums/inventory-movement-type.enum';
import { Warehouse } from './warehouse.entity';

/**
 * Represents a historical inventory quantity change for a product variant
 * in a specific warehouse.
 *
 * InventoryMovement records provide an audit trail of operations that
 * change or reserve stock quantities.
 *
 * Each movement is associated with exactly one product variant and one
 * warehouse. It stores the movement type, the affected quantity, and
 * the stock quantities immediately before and after the operation.
 *
 * The beforeQuantity and afterQuantity fields preserve the resulting
 * inventory state at the time of the operation, making it possible to
 * inspect how a stock balance changed without relying only on the
 * current InventoryStock record.
 *
 * Optional reference fields can associate a movement with an external
 * or application-level business record, such as an order, purchase,
 * return, or another inventory-related operation.
 *
 * The reason field provides additional human-readable context for the
 * movement.
 *
 * Database constraints ensure that:
 *
 * - Movement quantity is strictly positive.
 * - The quantity before the movement cannot be negative.
 * - The quantity after the movement cannot be negative.
 *
 * Indexes support retrieving movement history by product variant or
 * warehouse, ordered by creation time.
 *
 * Movement records are historical records and should be retained for
 * inventory traceability. Both product variant and warehouse deletion
 * are restricted while movement records reference them.
 *
 * Database table: inventory_movements
 *
 * @see InventoryStock
 * @see InventoryMovementType
 */
@Entity('inventory_movements')
@Index('idx_inventory_movements_variant_created', ['variantId', 'createdAt'])
@Index('idx_inventory_movements_warehouse_created', [
  'warehouseId',
  'createdAt',
])
@Check('chk_inventory_movements_quantity_positive', '`quantity` > 0')
@Check('chk_inventory_movements_before_nonnegative', '`before_quantity` >= 0')
@Check('chk_inventory_movements_after_nonnegative', '`after_quantity` >= 0')
export class InventoryMovement extends AppBaseEntity {
  // ─────────────────────────────────────────────
  // Product variant relationship
  // ─────────────────────────────────────────────

  /**
   * Database identifier of the product variant affected by this movement.
   *
   * This scalar field stores the foreign key value used to associate
   * the movement with its product variant.
   *
   * It is mapped to the variant_id database column and is indexed together
   * with createdAt to support efficient retrieval of a variant's
   * chronological inventory history.
   *
   * @see ProductVariant
   */
  @Column({
    name: 'variant_id',
    type: 'int',
  })
  variantId: number;

  /**
   * Product variant affected by this inventory movement.
   *
   * Multiple movement records can reference the same product variant,
   * allowing the application to maintain a chronological history of
   * all inventory operations involving that variant.
   *
   * The RESTRICT deletion policy prevents deletion of a product variant
   * while historical movement records reference it.
   *
   * This is the owning side of the relationship. The inverse collection
   * is defined by ProductVariant.movements.
   *
   * @see ProductVariant
   */
  @ManyToOne(() => ProductVariant, (variant) => variant.movements, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'variant_id',
  })
  variant: ProductVariant;

  // ─────────────────────────────────────────────
  // Warehouse relationship
  // ─────────────────────────────────────────────

  /**
   * Database identifier of the warehouse in which the movement occurred.
   *
   * This scalar field stores the foreign key value used to associate
   * the movement with its warehouse.
   *
   * It is mapped to the warehouse_id database column and is indexed
   * together with createdAt to support efficient retrieval of a
   * warehouse's chronological inventory history.
   *
   * @see Warehouse
   */
  @Column({
    name: 'warehouse_id',
    type: 'int',
  })
  warehouseId: number;

  /**
   * Warehouse associated with this inventory movement.
   *
   * The relationship identifies the storage location where the affected
   * product variant's inventory quantity changed.
   *
   * The RESTRICT deletion policy prevents deletion of a warehouse while
   * historical movement records reference it.
   *
   * This is the owning side of the relationship. The inverse collection
   * is defined by Warehouse.movements.
   *
   * @see Warehouse
   */
  @ManyToOne(() => Warehouse, (warehouse) => warehouse.movements, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'warehouse_id',
  })
  warehouse: Warehouse;

  // ─────────────────────────────────────────────
  // Movement information
  // ─────────────────────────────────────────────

  /**
   * Type of inventory operation represented by this record.
   *
   * The value must be one of the members defined by InventoryMovementType.
   *
   * Supported operations include purchases, sales, returns, manual
   * adjustments, reservations, and reservation releases.
   *
   * The exact effect of each movement on total or reserved inventory
   * is determined by the inventory business logic that processes it.
   *
   * @see InventoryMovementType
   */
  @Column({
    type: 'enum',
    enum: InventoryMovementType,
  })
  type: InventoryMovementType;

  /**
   * Positive quantity associated with this movement.
   *
   * This field represents the magnitude of the inventory operation.
   * It is always stored as a positive integer; the movement type and
   * business operation determine whether the operation increases,
   * decreases, reserves, or releases inventory.
   *
   * A database check constraint rejects zero or negative values.
   *
   * @example 10
   */
  @Column({
    type: 'int',
  })
  quantity: number;

  /**
   * Total stock quantity immediately before the movement was applied.
   *
   * This value records the previous inventory balance at the time
   * of the operation.
   *
   * It provides historical context for auditing and reconstructing
   * inventory changes.
   *
   * A database check constraint ensures that this value is non-negative.
   *
   * @example 100
   */
  @Column({
    name: 'before_quantity',
    type: 'int',
  })
  beforeQuantity: number;

  /**
   * Total stock quantity immediately after the movement was applied.
   *
   * This value records the resulting inventory balance after the
   * operation was processed.
   *
   * Together with beforeQuantity and quantity, it allows the application
   * to inspect the recorded effect of the movement.
   *
   * A database check constraint ensures that this value is non-negative.
   *
   * @example 90
   */
  @Column({
    name: 'after_quantity',
    type: 'int',
  })
  afterQuantity: number;

  // ─────────────────────────────────────────────
  // Optional business reference
  // ─────────────────────────────────────────────

  /**
   * Type or category of the business record associated with this movement.
   *
   * This optional field identifies the kind of application-level record
   * that caused or is associated with the inventory operation.
   *
   * It can be used to describe references such as orders, purchases,
   * returns, or other business operations.
   *
   * The value is stored as a varchar column with a maximum length
   * of 100 characters.
   *
   * No direct TypeORM relationship is declared for this field; it is
   * stored as reference metadata.
   *
   * @example "ORDER"
   */
  @Column({
    name: 'reference_type',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  referenceType: string | null;

  /**
   * Identifier of the business record associated with this movement.
   *
   * This optional field stores the database identifier of the referenced
   * record described by referenceType.
   *
   * The pair referenceType and referenceId can be used by application
   * logic to locate the source operation.
   *
   * This field does not declare a database foreign key to another entity.
   *
   * @example 1250
   */
  @Column({
    name: 'reference_id',
    type: 'int',
    nullable: true,
  })
  referenceId: number | null;

  /**
   * Optional human-readable explanation of the inventory operation.
   *
   * This field can contain additional context about why the movement
   * was recorded, especially for manual adjustments or operational
   * corrections.
   *
   * It is stored as a nullable varchar column with a maximum length
   * of 255 characters.
   *
   * @example "Initial stock registration"
   */
  @Column({
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  reason: string | null;
}
