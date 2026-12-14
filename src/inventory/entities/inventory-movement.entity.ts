import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities';
import { User } from '../../users/entities/user.entity';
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
 * warehouse. It stores the movement type, affected quantity, and stock
 * quantities immediately before and after the operation.
 *
 * Optional reference fields associate movements with business records
 * such as orders, purchases, returns, or other inventory operations.
 *
 * Administrative operations can also reference the user who performed
 * the operation. System-generated movements may have no associated user.
 *
 * Movement records are historical records and should be retained for
 * inventory traceability.
 *
 * Database table: inventory_movements
 *
 * @see InventoryStock
 * @see InventoryMovementType
 * @see User
 */
@Entity('inventory_movements')
@Index('idx_inventory_movements_variant_created', ['variantId', 'createdAt'])
@Index('idx_inventory_movements_warehouse_created', [
  'warehouseId',
  'createdAt',
])
@Index('idx_inventory_movements_performed_by_user', ['performedByUserId'])
@Check('chk_inventory_movements_quantity_positive', '`quantity` > 0')
@Check('chk_inventory_movements_before_nonnegative', '`before_quantity` >= 0')
@Check('chk_inventory_movements_after_nonnegative', '`after_quantity` >= 0')
export class InventoryMovement extends AppBaseEntity {
  /**
   * Database identifier of the product variant affected by this movement.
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
   * Historical movement records prevent deletion of referenced variants.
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

  /**
   * Database identifier of the warehouse in which the movement occurred.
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
   * Historical movement records prevent deletion of referenced warehouses.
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

  /**
   * Identifier of the user who directly performed this inventory operation.
   *
   * This field is populated for manually initiated administrative
   * operations. System-generated movements may leave it null.
   *
   * @see User
   */
  @Column({
    name: 'performed_by_user_id',
    type: 'int',
    nullable: true,
  })
  performedByUserId: number | null;

  /**
   * User who directly performed this inventory operation.
   *
   * The SET NULL deletion policy preserves historical movement records
   * when the associated user is deleted.
   *
   * @see User
   */
  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({
    name: 'performed_by_user_id',
  })
  performedBy: User | null;

  /**
   * Type of inventory operation represented by this record.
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
   * The movement type and business operation determine whether inventory
   * increases, decreases, is reserved, or is released.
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
   * @example 90
   */
  @Column({
    name: 'after_quantity',
    type: 'int',
  })
  afterQuantity: number;

  /**
   * Type or category of the business record associated with this movement.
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
   * @example "Initial stock registration"
   */
  @Column({
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  reason: string | null;
}
