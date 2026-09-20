import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities';
import { VariantAttributeValue } from '../../attributes/entities/variant-attribute-value.entity';
import { CartItem } from '../../cart/entities/cart-item.entity';
import { CatalogItem } from '../../catalogs/entities/catalog-item.entity';
import { InventoryMovement } from '../../inventory/entities/inventory-movement.entity';
import { InventoryStock } from '../../inventory/entities/inventory-stock.entity';
import { OrderItem } from '../../orders/entities/order-item.entity';
import { ProductBundleItem } from './product-bundle-item.entity';
import { ProductPriceHistory } from './product-price-history.entity';
import { Product } from './product.entity';

@Entity('product_variants')
@Index('uq_product_variants_sku', ['sku'], { unique: true })
@Check('chk_product_variants_price_nonnegative', '`price` >= 0')
@Check(
  'chk_product_variants_compare_price_nonnegative',
  '`compare_price` IS NULL OR `compare_price` >= 0',
)
@Check(
  'chk_product_variants_min_order_quantity_positive',
  '`min_order_quantity` > 0',
)
@Check(
  'chk_product_variants_order_quantity_step_positive',
  '`order_quantity_step` > 0',
)
/**
 * Represents a purchasable product variant with SKU,
 * pricing, ordering rules, and inventory identity.
 */
export class ProductVariant extends AppBaseEntity {
  @Column({ name: 'product_id', type: 'int' })
  productId: number;

  @ManyToOne(() => Product, (product) => product.variants, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column({ type: 'varchar', length: 100 })
  sku: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  barcode: string | null;

  @Column({
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  price: string;

  @Column({
    name: 'compare_price',
    type: 'decimal',
    precision: 15,
    scale: 0,
    nullable: true,
  })
  comparePrice: string | null;

  @Column({
    type: 'boolean',
    default: true,
  })
  active: boolean;

  @Column({
    name: 'is_default',
    type: 'boolean',
    default: false,
  })
  isDefault: boolean;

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
    name: 'sort_order',
    type: 'int',
    nullable: true,
  })
  sortOrder: number | null;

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
