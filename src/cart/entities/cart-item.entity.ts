import { Check, Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { ProductVariant } from '../../products/entities/product-variant.entity';
import { Cart } from './cart.entity';

/**
 * Represents a product variant and its quantity in a shopping cart.
 *
 * Each cart item belongs to one cart and references one product variant.
 *
 * @remarks
 * A cart cannot contain duplicate entries for the same variant.
 * The quantity must always be greater than zero.
 */
@Entity('cart_items')
@Unique(['cart', 'variant'])
@Check('`quantity` > 0')
export class CartItem extends AppBaseEntity {
  /**
   * Cart containing this item.
   *
   * Deleting the cart also deletes all of its items.
   */
  @ManyToOne(() => Cart, (cart) => cart.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'cart_id' })
  cart!: Cart;

  /**
   * Product variant selected by the customer.
   *
   * Deleting a referenced variant is restricted while this cart item exists.
   */
  @ManyToOne(() => ProductVariant, (variant) => variant.cartItems, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'variant_id' })
  variant!: ProductVariant;

  /**
   * Current quantity of the selected product variant in the cart.
   *
   * Must be a positive integer.
   */
  @Column()
  quantity!: number;

  /**
   * Unit price stored when the cart item was created or updated.
   *
   * Stored as a decimal string to avoid floating-point precision issues.
   *
   * @remarks
   * This value must not be treated as the authoritative price during
   * order creation. The order service must validate the current price.
   */
  @Column({
    name: 'unit_price',
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  unitPrice!: string;
}
