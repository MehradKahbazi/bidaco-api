import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities';

import { Product } from './product.entity';
import { ProductBundleItem } from './product-bundle-item.entity';
import { ProductPriceHistory } from './product-price-history.entity';

import { VariantAttributeValue } from '../../attributes/entities/variant-attribute-value.entity';
import { CartItem } from '../../cart/entities/cart-item.entity';
import { CatalogItem } from '../../catalogs/entities/catalog-item.entity';
import { OrderItem } from '../../orders/entities/order-item.entity';

import { InventoryStock } from '../../inventory/entities/inventory-stock.entity';
import { InventoryMovement } from '../../inventory/entities/inventory-movement.entity';

@Entity('product_variants')
@Index('uq_product_variants_sku', ['sku'], {
  unique: true,
})
@Index('idx_product_variants_product', ['productId'])
/**
 * Represents a purchasable product variant with SKU and inventory identity.
 */
export class ProductVariant extends AppBaseEntity {
  @Column({
    name: 'product_id',
    type: 'int',
  })
  productId: number;

  @ManyToOne(() => Product, (product) => product.variants, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'product_id',
  })
  product: Product;

  @Column({
    type: 'varchar',
    length: 100,
  })
  sku: string;

  @Column({
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  name: string | null;

  @Column({
    type: 'decimal',
    precision: 15,
    scale: 2,
  })
  price: string;

  @Column({
    name: 'compare_at_price',
    type: 'decimal',
    precision: 15,
    scale: 2,
    nullable: true,
  })
  compareAtPrice: string | null;

  @Column({
    name: 'cost_price',
    type: 'decimal',
    precision: 15,
    scale: 2,
    nullable: true,
  })
  costPrice: string | null;

  @Column({
    name: 'min_order_quantity',
    type: 'int',
    default: 1,
  })
  minOrderQuantity: number;

  @Column({
    name: 'order_quantity_step',
    type: 'int',
    default: 1,
  })
  orderQuantityStep: number;

  @Column({
    type: 'boolean',
    default: true,
  })
  active: boolean;

  @OneToMany(
    () => VariantAttributeValue,
    (attributeValue) => attributeValue.variant,
  )
  attributeValues: VariantAttributeValue[];

  @OneToMany(() => InventoryStock, (stock) => stock.variant)
  stocks: InventoryStock[];

  @OneToMany(() => InventoryMovement, (movement) => movement.variant)
  movements: InventoryMovement[];

  @OneToMany(() => CartItem, (cartItem) => cartItem.variant)
  cartItems: CartItem[];

  @OneToMany(() => CatalogItem, (catalogItem) => catalogItem.variant)
  catalogItems: CatalogItem[];

  @OneToMany(() => OrderItem, (orderItem) => orderItem.variant)
  orderItems: OrderItem[];

  @OneToMany(() => ProductBundleItem, (bundleItem) => bundleItem.variant)
  bundleItems: ProductBundleItem[];

  @OneToMany(() => ProductPriceHistory, (priceHistory) => priceHistory.variant)
  priceHistory: ProductPriceHistory[];
}
