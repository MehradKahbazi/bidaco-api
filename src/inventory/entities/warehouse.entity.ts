import { Column, Entity, Index, OneToMany } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { InventoryStock } from './inventory-stock.entity';
import { InventoryMovement } from './inventory-movement.entity';

@Entity('warehouses')
@Index(['code'], { unique: true })
/**
 * Represents a physical or logical warehouse that holds inventory.
 */
export class Warehouse extends AppBaseEntity {
  @Column({ length: 150 }) name: string;
  @Column({ length: 50, unique: true }) code: string;
  @Column({ default: true }) active: boolean;
  @OneToMany(() => InventoryStock, (stock) => stock.warehouse)
  stocks: InventoryStock[];
  @OneToMany(() => InventoryMovement, (movement) => movement.warehouse)
  movements: InventoryMovement[];
}
