import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToMany,
  ManyToOne,
  OneToMany,
  OneToOne,
} from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { Product } from '../../products/entities/product.entity';
import { CouponCategory } from '../../discounts/entities/coupon-category.entity';
import { SeoMetadata } from '../../seo/entities/seo-metadata.entity';
@Entity('categories')
@Index(['slug'], { unique: true })
@Index(['parent'])
@Index(['active'])
/**
 * Represents a hierarchical product category and its catalog relationships.
 */
export class Category extends AppBaseEntity {
  @Column({ length: 200 }) name: string;
  @Column({ length: 220, unique: true }) slug: string;
  @Column({ type: 'text', nullable: true }) description: string | null;
  @Column({ type: 'varchar', length: 500, nullable: true }) image:
    string | null;
  @Column({ default: true }) active: boolean;
  @ManyToOne(() => Category, (c) => c.children, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'parent_id' })
  parent: Category | null;
  @OneToMany(() => Category, (c) => c.parent) children: Category[];
  @ManyToMany(() => Product, (p) => p.categories) products: Product[];
  @OneToMany(() => Product, (p) => p.primaryCategory)
  primaryProducts: Product[];
  @OneToMany(() => CouponCategory, (item) => item.category)
  couponCategories: CouponCategory[];
  @OneToOne(() => SeoMetadata, (s) => s.category) seo: SeoMetadata | null;
}
