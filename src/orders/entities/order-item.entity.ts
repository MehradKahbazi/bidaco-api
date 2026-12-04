import { Check, Column, Entity, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Order } from './order.entity';
import { ProductVariant } from '../../products/entities/product-variant.entity';

/**
 * Stores an immutable product and variant snapshot for an order item.
 *
 * @remarks
 * Product and variant names, SKU, price, and quantity are stored directly
 * so historical order details remain available after catalog changes.
 * The variant relation is nullable and uses SET NULL on deletion.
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
   * This relation is required. Deleting an order also deletes its items.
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
   * This relation is optional because the variant may be deleted later.
   * Historical product and variant information remains in snapshot fields.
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
   * This is a snapshot identifier rather than a required product relation.
   * It remains available even if the original product is removed.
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
   * This scalar value preserves the historical identifier independently
   * from the nullable current variant relation.
   */
  @Column({
    name: 'variant_id',
    type: 'int',
    nullable: true,
  })
  variantId!: number | null;

  /**
   * Product name snapshot displayed in the historical order.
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
   * Variant title snapshot, such as its selected attributes.
   *
   * @remarks
   * This field is nullable for products without a selected variant title.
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
   * The database stores monetary values with precision 15 and scale 0.
   * The value must not be recalculated from the current product price.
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
   * The database enforces totalPrice = quantity * unitPrice.
   */
  @Column({
    name: 'total_price',
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  totalPrice!: string;
}
