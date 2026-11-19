import { Check, Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { ProductVariant } from '../../products/entities/product-variant.entity';
import { Warehouse } from './warehouse.entity';

/**
 * Represents the current inventory quantity of a product variant
 * in a specific warehouse.
 *
 * InventoryStock is the source of the current stock balance for a
 * product variant at a particular storage location.
 *
 * A product variant can have separate stock records in multiple warehouses,
 * allowing the application to maintain independent inventory quantities
 * for each location.
 *
 * A warehouse can also contain stock records for multiple product variants.
 *
 * The combination of variant and warehouse must be unique. Therefore,
 * only one InventoryStock record can exist for a given product variant
 * in a given warehouse.
 *
 * The entity stores both the total physical quantity and the portion
 * of that quantity currently reserved for operations such as customer
 * orders or other inventory allocation workflows.
 *
 * The available quantity can be calculated as:
 *
 * availableQuantity = quantity - reservedQuantity
 *
 * Database constraints ensure that:
 *
 * - Total quantity cannot be negative.
 * - Reserved quantity cannot be negative.
 * - Reserved quantity cannot exceed total quantity.
 *
 * This entity stores the current inventory state. Historical changes
 * to inventory quantities are recorded separately through InventoryMovement.
 *
 * Database table: inventory_stocks
 */
@Entity('inventory_stocks')
@Unique(['variant', 'warehouse'])
@Check('`quantity` >= 0')
@Check('`reserved_quantity` >= 0')
@Check('`reserved_quantity` <= `quantity`')
export class InventoryStock extends AppBaseEntity {
  /**
   * Product variant whose inventory balance is represented by this record.
   *
   * The ManyToOne relationship allows a product variant to have separate
   * stock records in different warehouses.
   *
   * The database foreign key references the product_variants table through
   * the variant_id join column.
   *
   * The RESTRICT deletion policy prevents a product variant from being
   * deleted while an inventory stock record references it.
   *
   * This is the owning side of the relationship. The inverse collection
   * is defined by ProductVariant.stocks.
   *
   * @see ProductVariant
   */
  @ManyToOne(() => ProductVariant, (variant) => variant.stocks, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant;

  /**
   * Warehouse in which the product variant is stored.
   *
   * Each stock record belongs to exactly one warehouse. The same product
   * variant can be stored in other warehouses through separate
   * InventoryStock records.
   *
   * The database foreign key references the warehouses table through
   * the warehouse_id join column.
   *
   * The RESTRICT deletion policy prevents a warehouse from being deleted
   * while an inventory stock record references it.
   *
   * This is the owning side of the relationship. The inverse collection
   * is defined by Warehouse.stocks.
   *
   * @see Warehouse
   */
  @ManyToOne(() => Warehouse, (warehouse) => warehouse.stocks, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'warehouse_id' })
  warehouse: Warehouse;

  /**
   * Total physical quantity of the product variant recorded in this warehouse.
   *
   * This value represents the complete quantity currently recorded for the
   * variant, including both available and reserved units.
   *
   * The value must be greater than or equal to zero. This rule is enforced
   * by a database check constraint.
   *
   * The database default is zero, allowing a stock record to be initialized
   * without an explicitly supplied quantity.
   *
   * Available inventory is calculated by subtracting reservedQuantity
   * from this value.
   *
   * @default 0
   * @example 120
   */
  @Column({ default: 0 })
  quantity: number;

  /**
   * Portion of the total stock quantity currently reserved.
   *
   * Reserved quantity represents units that are allocated to an operation
   * but have not necessarily been physically deducted from the total stock.
   *
   * For example, inventory may be reserved for an order while the order
   * is being processed. The reservation reduces available inventory
   * without immediately reducing the total physical quantity.
   *
   * The value must be greater than or equal to zero and cannot exceed
   * the total quantity. Both conditions are enforced by database
   * check constraints.
   *
   * The database default is zero.
   *
   * Available inventory can be calculated as:
   *
   * availableQuantity = quantity - reservedQuantity
   *
   * @default 0
   * @example 15
   */
  @Column({ name: 'reserved_quantity', default: 0 })
  reservedQuantity: number;
}
