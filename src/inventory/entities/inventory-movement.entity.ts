import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities';
import { ProductVariant } from '../../products/entities/product-variant.entity';
import { InventoryMovementType } from '../enums/inventory-movement-type.enum';
import { Warehouse } from './warehouse.entity';

@Entity('inventory_movements')
@Index('idx_inventory_movements_variant_created', ['variantId', 'createdAt'])
@Index('idx_inventory_movements_warehouse_created', [
  'warehouseId',
  'createdAt',
])
@Check('chk_inventory_movements_quantity_positive', '`quantity` > 0')
@Check('chk_inventory_movements_before_nonnegative', '`before_quantity` >= 0')
@Check('chk_inventory_movements_after_nonnegative', '`after_quantity` >= 0')
/**
 * Records an inventory quantity change for a product variant
 * within a specific warehouse.
 */
export class InventoryMovement extends AppBaseEntity {
  // ─────────────────────────────────────────────
  // Variant
  // ─────────────────────────────────────────────

  @Column({
    name: 'variant_id',
    type: 'int',
  })
  variantId: number;

  @ManyToOne(() => ProductVariant, (variant) => variant.movements, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'variant_id',
  })
  variant: ProductVariant;

  // ─────────────────────────────────────────────
  // Warehouse
  // ─────────────────────────────────────────────

  @Column({
    name: 'warehouse_id',
    type: 'int',
  })
  warehouseId: number;

  @ManyToOne(() => Warehouse, (warehouse) => warehouse.movements, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'warehouse_id',
  })
  warehouse: Warehouse;

  // ─────────────────────────────────────────────
  // Movement
  // ─────────────────────────────────────────────

  @Column({
    type: 'enum',
    enum: InventoryMovementType,
  })
  type: InventoryMovementType;

  @Column({
    type: 'int',
  })
  quantity: number;

  @Column({
    name: 'before_quantity',
    type: 'int',
  })
  beforeQuantity: number;

  @Column({
    name: 'after_quantity',
    type: 'int',
  })
  afterQuantity: number;

  // ─────────────────────────────────────────────
  // Reference
  // ─────────────────────────────────────────────

  @Column({
    name: 'reference_type',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  referenceType: string | null;

  @Column({
    name: 'reference_id',
    type: 'int',
    nullable: true,
  })
  referenceId: number | null;

  @Column({
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  reason: string | null;
}
