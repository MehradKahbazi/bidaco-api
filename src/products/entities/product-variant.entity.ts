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

/**
 * Represents a purchasable variation of a product.
 *
 * A variant owns its SKU, barcode, price, comparison price, and ordering
 * constraints. Inventory is tracked per variant and warehouse through
 * InventoryStock records.
 *
 * Variants are also referenced by cart items, order items, catalog entries,
 * bundles, attribute values, and price history records.
 *
 * @class ProductVariant
 */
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
@Check(
  'chk_product_variants_max_online_order_quantity_positive',
  '`max_online_order_quantity` > 0',
)
export class ProductVariant extends AppBaseEntity {
  /**
   * Identifier of the parent product.
   *
   * This scalar property maps to the same database column used by the
   * product relation.
   */
  @Column({ name: 'product_id', type: 'int' })
  productId: number;

  /**
   * The product to which this variant belongs.
   *
   * Deleting the parent product cascades to its variants.
   */
  @ManyToOne(() => Product, (product) => product.variants, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  /**
   * The unique stock keeping unit assigned to this variant.
   *
   * The database enforces uniqueness across all product variants.
   *
   * @example "PAPER-A4-80G-WHITE"
   */
  @Column({ type: 'varchar', length: 100 })
  sku: string;

  /**
   * Optional barcode assigned to this variant.
   */
  @Column({ type: 'varchar', length: 100, nullable: true })
  barcode: string | null;

  /**
   * The current selling price of the variant.
   *
   * Stored as a decimal with precision 15 and scale 0.
   * The database constraint prevents negative prices.
   */
  @Column({
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  price: string;

  /**
   * Optional comparison price, such as the original price before a discount.
   *
   * Stored as a decimal with precision 15 and scale 0.
   * When provided, the value cannot be negative.
   */
  @Column({
    name: 'compare_price',
    type: 'decimal',
    precision: 15,
    scale: 0,
    nullable: true,
  })
  comparePrice: string | null;

  /**
   * Indicates whether the variant is enabled for use.
   *
   * Defaults to true. An inactive variant can remain stored even when it
   * should no longer be offered for new purchases.
   */
  @Column({
    type: 'boolean',
    default: true,
  })
  active: boolean;

  /**
   * Indicates whether this is the default variant of its product.
   *
   * Defaults to false. The application should ensure that the product's
   * default-variant policy is respected when variants are created or updated.
   */
  @Column({
    name: 'is_default',
    type: 'boolean',
    default: false,
  })
  isDefault: boolean;

  /**
   * Minimum quantity that can be ordered for this variant.
   *
   * Defaults to 1 and must remain greater than zero.
   */
  @Column({
    name: 'min_order_quantity',
    type: 'int',
    default: 1,
  })
  minOrderQuantity: number;

  /**
   * Required increment for order quantities.
   *
   * For example, a step of 5 allows quantities such as 5, 10, and 15.
   * Defaults to 1 and must remain greater than zero.
   */
  @Column({
    name: 'order_quantity_step',
    type: 'int',
    default: 1,
  })
  orderQuantityStep: number;

  /**
   * Maximum quantity of this variant that can be purchased online
   * in a single order.
   *
   * This value is configured independently for every variant.
   * Orders exceeding this limit must use the bulk order request flow.
   */
  @Column({
    name: 'max_online_order_quantity',
    type: 'int',
  })
  maxOnlineOrderQuantity: number;

  /**
   * Optional display and sorting position among sibling variants.
   */
  @Column({
    name: 'sort_order',
    type: 'int',
    nullable: true,
  })
  sortOrder: number | null;

  /**
   * Attribute values assigned to this variant.
   *
   * Each relation connects the variant to an AttributeValue record.
   */
  @OneToMany(
    () => VariantAttributeValue,
    (attributeValue) => attributeValue.variant,
  )
  attributeValues: VariantAttributeValue[];

  /**
   * Inventory balances for this variant across warehouses.
   *
   * Each InventoryStock record represents the quantity and reserved
   * quantity for one variant in one warehouse.
   */
  @OneToMany(() => InventoryStock, (stock) => stock.variant)
  stocks: InventoryStock[];

  /**
   * Inventory movements recorded for this variant.
   *
   * Movements preserve the history of stock changes.
   */
  @OneToMany(() => InventoryMovement, (movement) => movement.variant)
  movements: InventoryMovement[];

  /**
   * Cart entries that reference this variant.
   */
  @OneToMany(() => CartItem, (cartItem) => cartItem.variant)
  cartItems: CartItem[];

  /**
   * Catalog entries that reference this variant.
   */
  @OneToMany(() => CatalogItem, (catalogItem) => catalogItem.variant)
  catalogItems: CatalogItem[];

  /**
   * Order entries that reference this variant.
   *
   * These records may be important when deciding whether a variant can
   * be removed or should instead be deactivated.
   */
  @OneToMany(() => OrderItem, (orderItem) => orderItem.variant)
  orderItems: OrderItem[];

  /**
   * Bundle entries in which this variant is included.
   */
  @OneToMany(() => ProductBundleItem, (bundleItem) => bundleItem.variant)
  bundleItems: ProductBundleItem[];

  /**
   * Historical price records belonging to this variant.
   */
  @OneToMany(() => ProductPriceHistory, (priceHistory) => priceHistory.variant)
  priceHistory: ProductPriceHistory[];
}
