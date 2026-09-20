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
  OneToOne,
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
import { SeoMetadata } from '../../seo/entities/seo-metadata.entity';
import { CatalogItem } from '../../catalogs/entities/catalog-item.entity';
import { WishlistItem } from '../../wishlist/entities/wishlist-item.entity';
import { RecentlyViewedProduct } from '../../recently-viewed/entities/recently-viewed-product.entity';
@Entity('products')
@Index(['slug'], { unique: true })
@Index(['status', 'createdAt'])
@Index(['featured', 'status'])
@Check('`average_rating` >= 0 AND `average_rating` <= 5')
@Check('`review_count` >= 0')
/**
 * Represents a sellable catalog product and its variants, media, pricing
 * relationships, and discovery metadata.
 */
export class Product extends AppBaseEntity {
  @Column({ length: 250 }) name: string;
  @Column({ length: 270, unique: true }) slug: string;
  @Column({ type: 'longtext', nullable: true }) description: string | null;
  @Column({ name: 'short_description', type: 'text', nullable: true })
  shortDescription: string | null;
  @Column({ type: 'enum', enum: ProductStatus, default: ProductStatus.DRAFT })
  status: ProductStatus;
  @Column({ default: false }) featured: boolean;
  @ManyToOne(() => Category, (c) => c.primaryProducts, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'primary_category_id' })
  primaryCategory: Category | null;
  @ManyToOne(() => Brand, (b) => b.products, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'brand_id' })
  brand: Brand | null;
  @Column({
    name: 'average_rating',
    type: 'decimal',
    precision: 3,
    scale: 2,
    default: 0,
  })
  averageRating: string;
  @Column({ name: 'review_count', default: 0 }) reviewCount: number;
  @ManyToMany(() => Category, (c) => c.products)
  @JoinTable({
    name: 'product_categories',
    joinColumn: { name: 'product_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'category_id', referencedColumnName: 'id' },
  })
  categories: Category[];
  @OneToMany(() => ProductVariant, (v) => v.product) variants: ProductVariant[];
  @OneToMany(() => ProductMedia, (m) => m.product) media: ProductMedia[];
  @OneToMany(() => Review, (r) => r.product) reviews: Review[];
  @OneToMany(() => ProductSpecification, (s) => s.product)
  specifications: ProductSpecification[];
  @OneToMany(() => ProductRelation, (r) => r.product)
  relations: ProductRelation[];
  @OneToMany(() => ProductRelation, (r) => r.relatedProduct)
  relatedRelations: ProductRelation[];
  @OneToOne(() => SeoMetadata, (s) => s.product) seo: SeoMetadata | null;
  @OneToMany(() => CatalogItem, (i) => i.product) catalogItems: CatalogItem[];
  @OneToMany(() => WishlistItem, (i) => i.product)
  wishlistItems: WishlistItem[];
  @OneToMany(() => RecentlyViewedProduct, (i) => i.product)
  recentlyViewedProducts: RecentlyViewedProduct[];
}
