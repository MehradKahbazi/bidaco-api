import { Column, Entity, Index, OneToMany } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { InventoryStock } from './inventory-stock.entity';
import { InventoryMovement } from './inventory-movement.entity';

/**
 * Represents a physical or logical warehouse used to store product inventory.
 *
 * A warehouse is an independent inventory location. Product variants are
 * associated with warehouses through InventoryStock records rather than
 * through a direct relationship between products and warehouses.
 *
 * Each warehouse has a human-readable name, a unique business code, and
 * an activation status that determines whether it is available for
 * operational inventory activities.
 *
 * Warehouse records are based on AppBaseEntity, which provides the common
 * database identifier, creation timestamp, update timestamp, and soft-delete
 * timestamp.
 *
 * A warehouse can be associated with multiple stock records and multiple
 * inventory movement records.
 *
 * Existing stock and movement history should be preserved when a warehouse
 * is no longer operational. In such cases, the warehouse should normally be
 * deactivated instead of physically deleted.
 *
 * Database table: warehouses
 */
@Entity('warehouses')
@Index(['code'], { unique: true })
export class Warehouse extends AppBaseEntity {
  /**
   * Human-readable name of the warehouse.
   *
   * This field identifies the warehouse in administrative interfaces and
   * other application areas where warehouse information is displayed.
   *
   * The database column is a varchar field with a maximum length of
   * 150 characters.
   *
   * @example "Main Warehouse"
   */
  @Column({ length: 150 })
  name: string;

  /**
   * Unique business code assigned to the warehouse.
   *
   * This code provides a stable business-level identifier that can be used
   * independently of the database-generated primary key.
   *
   * A unique database index prevents two warehouse records from having
   * the same code.
   *
   * The database column is a varchar field with a maximum length of
   * 50 characters.
   *
   * @example "MAIN-001"
   */
  @Column({ length: 50 })
  code: string;

  /**
   * Indicates whether the warehouse is currently active.
   *
   * Active warehouses can be made available for new inventory operations.
   * Inactive warehouses remain persisted and retain their existing stock
   * and movement history, but should not be offered as destinations for
   * new inventory assignments.
   *
   * The database default is true, so a warehouse is active when this
   * property is not explicitly provided during insertion.
   *
   * @default true
   */
  @Column({ default: true })
  active: boolean;

  /**
   * Stock records associated with this warehouse.
   *
   * Each InventoryStock record represents the current quantity of one
   * product variant stored in this warehouse.
   *
   * The collection is the inverse side of the ManyToOne relationship
   * declared in InventoryStock. A separate stock record can exist for
   * each product variant stored in this warehouse.
   *
   * @see InventoryStock
   */
  @OneToMany(() => InventoryStock, (stock) => stock.warehouse)
  stocks: InventoryStock[];

  /**
   * Historical inventory movements associated with this warehouse.
   *
   * Each InventoryMovement record represents a stock-changing operation
   * involving a product variant in this warehouse, including purchases,
   * sales, returns, adjustments, reservations, and releases.
   *
   * The collection is the inverse side of the ManyToOne relationship
   * declared in InventoryMovement.
   *
   * Movement history provides traceability for inventory changes and
   * should be retained even when the warehouse becomes inactive.
   *
   * @see InventoryMovement
   */
  @OneToMany(() => InventoryMovement, (movement) => movement.warehouse)
  movements: InventoryMovement[];
}
