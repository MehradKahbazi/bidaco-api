import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities';
import { ProductVariant } from '../../products/entities/product-variant.entity';
import { Warehouse } from './warehouse.entity';

/**
 * Direction or reason represented by an inventory movement.
 */
export enum InventoryMovementType {
  IN = 'IN',
  OUT = 'OUT',
  ADJUSTMENT = 'ADJUSTMENT',
  RESERVE = 'RESERVE',
  RELEASE = 'RELEASE',
}

@Entity('inventory_movements')
@Index('idx_inventory_movements_variant', ['variantId'])
@Index('idx_inventory_movements_warehouse', ['warehouseId'])
@Index('idx_inventory_movements_created_at', ['createdAt'])
@Index('idx_inventory_movements_variant_warehouse', [
  'variantId',
  'warehouseId',
])
/**
 * Records a stock quantity change for an inventory item.
 */
export class InventoryMovement extends AppBaseEntity {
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
    name: 'reference_type',
    type: 'varchar',
    length: 50,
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
    length: 500,
    nullable: true,
  })
  note: string | null;
}
