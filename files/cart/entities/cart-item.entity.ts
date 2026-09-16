import { Check, Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Cart } from './cart.entity';
import { ProductVariant } from '../../catalog/products/entities/product-variant.entity';
@Entity('cart_items')
@Unique(['cart', 'variant'])
@Check('`quantity` > 0')
export class CartItem extends AppBaseEntity {
  @ManyToOne(() => Cart, (cart) => cart.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cart_id' })
  cart: Cart;
  @ManyToOne(() => ProductVariant, (variant) => variant.cartItems, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant;
  @Column() quantity: number;
  @Column({ name: 'unit_price', type: 'decimal', precision: 15, scale: 0 })
  unitPrice: string;
}
