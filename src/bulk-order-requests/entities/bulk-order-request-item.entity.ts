import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { ProductVariant } from '../../products/entities/product-variant.entity';

import { BulkOrderRequest } from './bulk-order-request.entity';

/**
 * Represents a product variant included in a bulk order request.
 *
 * Product and variant information is stored as a snapshot so that
 * historical request details remain available even if the original
 * product or variant changes later.
 */
@Entity('bulk_order_request_items')
@Index('IDX_bulk_order_request_items_request_created_at', [
  'request',
  'createdAt',
])
@Check('CHK_bulk_order_request_items_quantity_positive', '`quantity` > 0')
@Check(
  'CHK_bulk_order_request_items_unit_price_non_negative',
  '`unit_price` >= 0',
)
@Check(
  'CHK_bulk_order_request_items_total_price_non_negative',
  '`total_price` >= 0',
)
@Check(
  'CHK_bulk_order_request_items_total_matches',
  '`total_price` = `quantity` * `unit_price`',
)
export class BulkOrderRequestItem extends AppBaseEntity {
  /**
   * Original product identifier.
   *
   * This is intentionally a snapshot value and does not have
   * a foreign key to the products table.
   */
  @Column({
    name: 'product_id',
    type: 'int',
  })
  productId: number;

  /**
   * Original variant identifier.
   *
   * It is retained as a nullable snapshot because the original
   * variant may be deleted in the future.
   */
  @Column({
    name: 'variant_id',
    type: 'int',
    nullable: true,
  })
  variantId: number | null;

  /**
   * Product name captured when the request was created.
   */
  @Column({
    name: 'product_name',
    type: 'varchar',
    length: 250,
  })
  productName: string;

  /**
   * Product SKU captured when the request was created.
   */
  @Column({
    type: 'varchar',
    length: 100,
  })
  sku: string;

  /**
   * Variant title captured when the request was created.
   */
  @Column({
    name: 'variant_title',
    type: 'varchar',
    length: 250,
    nullable: true,
  })
  variantTitle: string | null;

  /**
   * Requested quantity.
   */
  @Column({
    type: 'int',
  })
  quantity: number;

  /**
   * Unit price captured when the request was created.
   */
  @Column({
    name: 'unit_price',
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  unitPrice: string;

  /**
   * Total price for this item.
   */
  @Column({
    name: 'total_price',
    type: 'decimal',
    precision: 15,
    scale: 0,
  })
  totalPrice: string;

  /**
   * Parent bulk order request.
   */
  @ManyToOne(() => BulkOrderRequest, (request) => request.items, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'request_id',
    foreignKeyConstraintName: 'FK_bulk_order_request_items_request',
  })
  request: BulkOrderRequest;

  /**
   * Original product variant, if it still exists.
   *
   * Deleting a variant must not delete its historical request item.
   */
  @ManyToOne(() => ProductVariant, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({
    name: 'variant_id',
    foreignKeyConstraintName: 'FK_bulk_order_request_items_variant',
  })
  variant: ProductVariant | null;
}
