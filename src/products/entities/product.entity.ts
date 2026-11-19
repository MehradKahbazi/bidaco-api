import {
  Column,
  Check,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
} from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { ProductStatus } from '../enums/product-status.enum';
import { Category } from '../../categories/entities/category.entity';
import { Brand } from '../../brands/entities/brand.entity';
import { ProductVariant } from './product-variant.entity';
import { ProductMedia } from '../../media/entities/product-media.entity';
import { Review } from '../../reviews/entities/review.entity';
import { ProductSpecification } from './product-specification.entity';
import { ProductRelation } from './product-relation.entity';
import { CatalogItem } from '../../catalogs/entities/catalog-item.entity';
import { WishlistItem } from '../../wishlist/entities/wishlist-item.entity';
import { RecentlyViewedProduct } from '../../recently-viewed/entities/recently-viewed-product.entity';

/**
 * Represents a product in the store catalog.
 *
 * A product contains the shared information of an item, such as its name,
 * descriptions, publication status, brand, and category assignments.
 * Purchasable options and their prices are managed through ProductVariant.
 *
 * A product can also be associated with media, specifications, reviews,
 * catalog entries, wishlist entries, and product-to-product relationships.
 *
 * @class Product
 */
@Entity('products')
@Index(['slug'], { unique: true })
@Index(['status', 'createdAt'])
@Index(['featured', 'status'])
@Check('`average_rating` >= 0 AND `average_rating` <= 5')
@Check('`review_count` >= 0')
export class Product extends AppBaseEntity {
  /**
   * The display name of the product.
   *
   * @example "A4 Copy Paper"
   */
  @Column({ length: 250 })
  name: string;

  /**
   * The unique URL-friendly identifier of the product.
   *
   * This value is used to locate the product through public-facing routes.
   *
   * @example "a4-copy-paper"
   */
  @Column({ length: 270 })
  slug: string;

  /**
   * The full product description.
   *
   * This field is nullable and may contain long-form descriptive content.
   */
  @Column({ type: 'longtext', nullable: true })
  description: string | null;

  /**
   * A shorter product description intended for compact product previews.
   *
   * This field is nullable.
   */
  @Column({ name: 'short_description', type: 'text', nullable: true })
  shortDescription: string | null;

  /**
   * The publication state of the product.
   *
   * New products default to DRAFT and are not considered publicly active
   * until their status is changed to ACTIVE.
   */
  @Column({ type: 'enum', enum: ProductStatus, default: ProductStatus.DRAFT })
  status: ProductStatus;

  /**
   * Indicates whether the product is marked as featured.
   *
   * Featured products can be highlighted in storefront sections.
   * Defaults to false.
   */
  @Column({ default: false })
  featured: boolean;

  /**
   * The primary category assigned to the product.
   *
   * This is an optional relation. If the referenced category is deleted,
   * the foreign key is set to null.
   */
  @ManyToOne(() => Category, (c) => c.primaryProducts, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'primary_category_id' })
  primaryCategory: Category | null;

  /**
   * The brand associated with the product.
   *
   * This relation is optional. If the referenced brand is deleted,
   * the foreign key is set to null.
   */
  @ManyToOne(() => Brand, (b) => b.products, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'brand_id' })
  brand: Brand | null;

  /**
   * The average rating calculated from the product's reviews.
   *
   * Stored as a decimal value with two fractional digits.
   * The database constraint restricts the value to the range 0–5.
   */
  @Column({
    name: 'average_rating',
    type: 'decimal',
    precision: 3,
    scale: 2,
    default: 0,
  })
  averageRating: string;

  /**
   * The number of reviews counted for this product.
   *
   * The database constraint prevents negative values.
   */
  @Column({ name: 'review_count', default: 0 })
  reviewCount: number;

  /**
   * All categories associated with this product.
   *
   * This many-to-many relation is stored in the product_categories
   * junction table. It is separate from the optional primaryCategory
   * relation.
   */
  @ManyToMany(() => Category, (c) => c.products)
  @JoinTable({
    name: 'product_categories',
    joinColumn: { name: 'product_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'category_id', referencedColumnName: 'id' },
  })
  categories: Category[];

  /**
   * Purchasable variants belonging to this product.
   *
   * Variants contain SKU, barcode, price, ordering rules, and inventory
   * relationships.
   */
  @OneToMany(() => ProductVariant, (v) => v.product)
  variants: ProductVariant[];

  /**
   * Media assignments associated with this product.
   *
   * ProductMedia records determine the media order, alternative text,
   * and primary-image designation.
   */
  @OneToMany(() => ProductMedia, (m) => m.product)
  media: ProductMedia[];

  /**
   * Reviews submitted for this product.
   */
  @OneToMany(() => Review, (r) => r.product)
  reviews: Review[];

  /**
   * Product-level specifications.
   *
   * These specifications are stored separately from variant attribute
   * values and describe properties shared by the product.
   */
  @OneToMany(() => ProductSpecification, (s) => s.product)
  specifications: ProductSpecification[];

  /**
   * Outgoing product relationships.
   *
   * Each record identifies another product related to this product,
   * for example a similar or complementary item.
   */
  @OneToMany(() => ProductRelation, (r) => r.product)
  relations: ProductRelation[];

  /**
   * Incoming product relationships.
   *
   * These records represent relationships in which this product is
   * the related product rather than the source product.
   */
  @OneToMany(() => ProductRelation, (r) => r.relatedProduct)
  relatedRelations: ProductRelation[];

  /**
   * Catalog entries associated with this product.
   */
  @OneToMany(() => CatalogItem, (i) => i.product)
  catalogItems: CatalogItem[];

  /**
   * Wishlist entries referencing this product.
   */
  @OneToMany(() => WishlistItem, (i) => i.product)
  wishlistItems: WishlistItem[];

  /**
   * Recently viewed records referencing this product.
   */
  @OneToMany(() => RecentlyViewedProduct, (i) => i.product)
  recentlyViewedProducts: RecentlyViewedProduct[];
}
