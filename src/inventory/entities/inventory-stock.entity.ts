import { Check, Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { ProductVariant } from '../../products/entities/product-variant.entity';
import { Warehouse } from './warehouse.entity';

/**
 * Represents the current inventory quantity of a product variant
 * in a specific warehouse.
 *
 * InventoryStock is the source of current stock state for a product
 * variant at a particular storage location.
 *
 * Each product variant can have separate stock records in multiple
 * warehouses. Each warehouse can also contain stock records for
 * multiple product variants.
 *
 * The combination of variant and warehouse must be unique.
 *
 * The entity stores total physical quantity and the portion currently
 * reserved for operations such as customer orders.
 *
 * Available quantity is calculated as:
 *
 * availableQuantity = quantity - reservedQuantity
 *
 * Database constraints ensure that:
 *
 * - Total quantity cannot be negative.
 * - Reserved quantity cannot be negative.
 * - Reserved quantity cannot exceed total quantity.
 * - Every stock record belongs to exactly one variant and warehouse.
 *
 * Historical inventory changes are recorded separately through
 * InventoryMovement.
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
   * Each stock record must reference an existing product variant.
   *
   * The RESTRICT deletion policy prevents deleting a product variant
   * while inventory stock records reference it.
   *
   * @see ProductVariant
   */
  @ManyToOne(() => ProductVariant, (variant) => variant.stocks, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant;

  /**
   * Warehouse in which the product variant is stored.
   *
   * Each stock record must reference an existing warehouse.
   *
   * The RESTRICT deletion policy prevents deleting a warehouse
   * while inventory stock records reference it.
   *
   * @see Warehouse
   */
  @ManyToOne(() => Warehouse, (warehouse) => warehouse.stocks, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'warehouse_id' })
  warehouse: Warehouse;

  /**
   * Total physical quantity recorded for this variant in this warehouse.
   *
   * Includes both available and reserved units.
   *
   * Must be greater than or equal to zero.
   *
   * @default 0
   * @example 120
   */
  @Column({ default: 0 })
  quantity: number;

  /**
   * Portion of the total stock quantity currently reserved.
   *
   * Reserved quantity reduces available inventory without immediately
   * reducing the total physical quantity.
   *
   * Must be greater than or equal to zero and cannot exceed quantity.
   *
   * @default 0
   * @example 15
   */
  @Column({ name: 'reserved_quantity', default: 0 })
  reservedQuantity: number;
}
