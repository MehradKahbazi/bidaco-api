import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { InventoryMovementType } from '../enums/inventory-movement-type.enum';
import { ProductVariant } from '../../catalog/products/entities/product-variant.entity';
import { Warehouse } from './warehouse.entity';

@Entity('inventory_movements')
@Index(['variant', 'createdAt'])
@Index(['warehouse', 'createdAt'])
@Check('`quantity` > 0')
@Check('`before_quantity` >= 0')
@Check('`after_quantity` >= 0')
export class InventoryMovement extends AppBaseEntity {
  @ManyToOne(() => ProductVariant, (variant) => variant.stocks, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant;
  @ManyToOne(() => Warehouse, (warehouse) => warehouse.movements, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'warehouse_id' })
  warehouse: Warehouse;
  @Column({ type: 'enum', enum: InventoryMovementType })
  type: InventoryMovementType;
  @Column() quantity: number;
  @Column({ name: 'before_quantity' }) beforeQuantity: number;
  @Column({ name: 'after_quantity' }) afterQuantity: number;
  @Column({
    name: 'reference_type',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  referenceType: string | null;
  @Column({ name: 'reference_id', type: 'int', nullable: true }) referenceId:
    number | null;
  @Column({ type: 'varchar', length: 255, nullable: true }) reason:
    string | null;
}
