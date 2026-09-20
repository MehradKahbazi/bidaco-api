import { Check, Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { ProductVariant } from '../../products/entities/product-variant.entity';
import { Warehouse } from './warehouse.entity';

@Entity('inventory_stocks')
@Unique(['variant', 'warehouse'])
@Check('`quantity` >= 0')
@Check('`reserved_quantity` >= 0')
@Check('`reserved_quantity` <= `quantity`')
/**
 * Represents the current stock level of a product variant in a warehouse.
 */
export class InventoryStock extends AppBaseEntity {
  @ManyToOne(() => ProductVariant, (variant) => variant.stocks, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant;
  @ManyToOne(() => Warehouse, (warehouse) => warehouse.stocks, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'warehouse_id' })
  warehouse: Warehouse;
  @Column({ default: 0 }) quantity: number;
  @Column({ name: 'reserved_quantity', default: 0 }) reservedQuantity: number;
}
