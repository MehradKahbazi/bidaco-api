import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { AppBaseEntity } from '../../../common/database/entities/app-base.entity';
import { Product } from './product.entity';
import { VariantAttributeValue } from '../../attributes/entities/variant-attribute-value.entity';
import { InventoryStock } from '../../../inventory/entities/inventory-stock.entity';
import { ProductPriceHistory } from './product-price-history.entity';
import { CartItem } from '../../../cart/entities/cart-item.entity';
import { OrderItem } from '../../../orders/entities/order-item.entity';
import { CatalogItem } from '../../../catalogs/entities/catalog-item.entity';
import { ProductBundleItem } from './product-bundle-item.entity';
@Entity('product_variants')
@Index(['sku'], { unique: true })
@Check('`price` >= 0')
@Check('`compare_price` IS NULL OR `compare_price` >= 0')
@Check('`min_order_quantity` > 0')
@Check('`order_quantity_step` > 0')
export class ProductVariant extends AppBaseEntity {
  @ManyToOne(() => Product, (p) => p.variants, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_id' })
  product: Product;
  @Column({ length: 100, unique: true }) sku: string;
  @Column({ type: 'varchar', length: 100, nullable: true }) barcode:
    string | null;
  @Column({ type: 'decimal', precision: 15, scale: 0 }) price: string;
  @Column({
    name: 'compare_price',
    type: 'decimal',
    precision: 15,
    scale: 0,
    nullable: true,
  })
  comparePrice: string | null;
  @Column({ default: true }) active: boolean;
  @Column({ name: 'is_default', default: false }) isDefault: boolean;
  @Column({ name: 'min_order_quantity', default: 1 }) minOrderQuantity: number;
  @Column({ name: 'order_quantity_step', default: 1 })
  orderQuantityStep: number;
  @Column({ name: 'sort_order', type: 'int', nullable: true }) sortOrder:
    number | null;
  @OneToMany(() => VariantAttributeValue, (v) => v.variant)
  attributeValues: VariantAttributeValue[];
  @OneToMany(() => InventoryStock, (s) => s.variant) stocks: InventoryStock[];
  @OneToMany(() => ProductPriceHistory, (h) => h.variant)
  priceHistory: ProductPriceHistory[];
  @OneToMany(() => CartItem, (i) => i.variant) cartItems: CartItem[];
  @OneToMany(() => OrderItem, (i) => i.variant) orderItems: OrderItem[];
  @OneToMany(() => CatalogItem, (i) => i.variant) catalogItems: CatalogItem[];
  @OneToMany(() => ProductBundleItem, (i) => i.variant)
  bundleItems: ProductBundleItem[];
}
