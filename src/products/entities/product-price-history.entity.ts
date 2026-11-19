import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { ProductVariant } from './product-variant.entity';

/**
 * Records a price snapshot for a product variant.
 *
 * Each record stores the selling price and optional comparison price
 * associated with a variant at a particular point in time.
 *
 * The createdAt field inherited from AppBaseEntity can be used to order
 * these records chronologically.
 *
 * @class ProductPriceHistory
 */
@Entity('product_price_history')
@Index(['variant', 'createdAt'])
@Check('`price` >= 0')
@Check('`compare_price` IS NULL OR `compare_price` >= 0')
export class ProductPriceHistory extends AppBaseEntity {
  /**
   * The variant whose price is recorded.
   *
   * Deleting the variant cascades to its price history records.
   */
  @ManyToOne(() => ProductVariant, (variant) => variant.priceHistory, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant;

  /**
   * Selling price captured in this history record.
   *
   * Stored as a decimal with precision 15 and scale 0.
   * Negative values are rejected by a database check constraint.
   */
  @Column({ type: 'decimal', precision: 15, scale: 0 })
  price: string;

  /**
   * Optional comparison price captured alongside the selling price.
   *
   * Stored as a decimal with precision 15 and scale 0.
   * When provided, it cannot be negative.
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
   * Optional explanation for why this price record was created.
   *
   * @example "Initial product price"
   * @example "Seasonal price adjustment"
   */
  @Column({ type: 'varchar', length: 255, nullable: true })
  reason: string | null;
}
