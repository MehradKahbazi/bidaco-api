import { Check, Column, Entity, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { ProductVariant } from '../../products/entities/product-variant.entity';

import { Order } from './order.entity';

/**
 * Stores an immutable product and variant snapshot for an order item.
 *
 * @remarks
 * Product and variant information is copied into this entity when an order
 * is created. Historical order details therefore remain available even if
 * the original product or variant is subsequently modified or deleted.
 *
 * The current ProductVariant relation is optional and uses SET NULL when
 * the referenced variant is deleted.
 */
@Entity('order_items')
@Check('`quantity` > 0')
@Check('`unit_price` >= 0')
@Check('`total_price` >= 0')
@Check('`total_price` = (`quantity` * `unit_price`)')
export class OrderItem extends AppBaseEntity {
  /**
   * Parent order containing this item.
   *
   * @remarks
   * This is a required Many-to-One relationship.
   * Deleting the parent order also deletes its associated items.
   */
  @ManyToOne(() => Order, (order) => order.items, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'order_id' })
  order!: Order;

  /**
   * Current product variant associated with this order item.
   *
   * @remarks
   * This relation is nullable because the original variant may be deleted.
   * Historical variant information remains available through the snapshot
   * fields stored in this entity.
   */
  @ManyToOne(() => ProductVariant, (variant) => variant.orderItems, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'variant_id' })
  variant!: ProductVariant | null;

  /**
   * Original product identifier captured when the order was created.
   *
   * @remarks
   * This is a snapshot identifier, not a required product relationship.
   * It remains available even if the original product is deleted.
   */
  @Column({
    name: 'product_id',
    type: 'int',
    nullable: true,
  })
  productId!: number | null;

  /**
   * Original variant identifier captured when the order was created.
   *
   * @remarks
   * This scalar snapshot preserves the original identifier independently
   * of the nullable current variant relation.
   */
  @Column({
    name: 'variant_id',
    type: 'int',
    nullable: true,
  })
  variantId!: number | null;

  /**
   * Product name snapshot displayed in historical order details.
   */
  @Column({
    name: 'product_name',
    type: 'varchar',
    length: 250,
  })
  productName!: string;

  /**
   * Product SKU snapshot captured at order creation.
   */
  @Column({
    type: 'varchar',
    length: 100,
  })
  sku!: string;

  /**
   * Variant title snapshot, including its selected attributes when available.
   *
   * @remarks
   * This field is nullable for products without a variant title.
   */
  @Column({
    name: 'variant_title',
    type: 'varchar',
    length: 250,
    nullable: true,
  })
  variantTitle!: string | null;

  /**
   * Number of units purchased for this order item.
   *
   * @remarks
   * The database requires this value to be greater than zero.
   */
  @Column({
    type: 'int',
  })
  quantity!: number;

  /**
   * Unit price snapshot stored as a decimal string.
   *
   * @remarks
   * Monetary values use precision 15 and scale 0.
   * This value must not be recalculated from the current catalog price.
   */
  @Column({
    name: 'unit_price',
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  unitPrice!: string;

  /**
   * Total price snapshot for this order item.
   *
   * @remarks
   * The database enforces the following calculation:
   * quantity * unitPrice.
   */
  @Column({
    name: 'total_price',
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  totalPrice!: string;
}
