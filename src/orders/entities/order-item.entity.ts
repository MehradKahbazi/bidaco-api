import { Check, Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Order } from './order.entity';
import { ProductVariant } from '../../products/entities/product-variant.entity';
@Entity('order_items')
@Check('`quantity` > 0')
@Check('`unit_price` >= 0')
@Check('`total_price` >= 0')
@Check('`total_price` = (`quantity` * `unit_price`)')
/**
 * Captures a product snapshot and quantity included in an order.
 */
export class OrderItem extends AppBaseEntity {
  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order!: Order;
  @ManyToOne(() => ProductVariant, (variant) => variant.orderItems, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant | null;
  @Column({ name: 'product_id', type: 'int', nullable: true }) productId:
    number | null;
  @Column({ name: 'variant_id', type: 'int', nullable: true }) variantId:
    number | null;
  @Column({ name: 'product_name', length: 250 }) productName: string;
  @Column({ length: 100 }) sku: string;
  @Column({
    name: 'variant_title',
    type: 'varchar',
    length: 250,
    nullable: true,
  })
  variantTitle: string | null;
  @Column() quantity: number;
  @Column({ name: 'unit_price', type: 'decimal', precision: 15, scale: 0 })
  unitPrice: string;
  @Column({ name: 'total_price', type: 'decimal', precision: 15, scale: 0 })
  totalPrice: string;
}
