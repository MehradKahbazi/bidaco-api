import { Column, Entity, JoinColumn, OneToOne, Unique } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { SeoEntityType } from '../enums/seo-entity-type.enum';
import { Product } from '../../catalog/products/entities/product.entity';
import { Category } from '../../catalog/categories/entities/category.entity';
import { BlogPost } from '../../blog/entities/blog-post.entity';
import { BlogCategory } from '../../blog/entities/blog-category.entity';
import { Page } from '../../pages/entities/page.entity';
@Entity('seo_metadata')
@Unique(['entityType', 'entityId'])
export class SeoMetadata extends AppBaseEntity {
  @Column({ name: 'entity_type', type: 'enum', enum: SeoEntityType })
  entityType: SeoEntityType;
  @Column({ name: 'entity_id' }) entityId: number;
  @Column({ name: 'meta_title', type: 'varchar', length: 250, nullable: true })
  metaTitle: string | null;
  @Column({ name: 'meta_description', type: 'text', nullable: true })
  metaDescription: string | null;
  @Column({
    name: 'canonical_url',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  canonicalUrl: string | null;
  @Column({ name: 'og_title', type: 'varchar', length: 250, nullable: true })
  ogTitle: string | null;
  @Column({ name: 'og_description', type: 'text', nullable: true })
  ogDescription: string | null;
  @Column({ name: 'og_image', type: 'varchar', length: 1000, nullable: true })
  ogImage: string | null;
  @Column({
    name: 'twitter_title',
    type: 'varchar',
    length: 250,
    nullable: true,
  })
  twitterTitle: string | null;
  @Column({ name: 'twitter_description', type: 'text', nullable: true })
  twitterDescription: string | null;
  @Column({
    name: 'twitter_image',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  twitterImage: string | null;
  @Column({ default: true }) index: boolean;
  @Column({ default: true }) follow: boolean;
  @Column({ name: 'structured_data_override', type: 'json', nullable: true })
  structuredDataOverride: Record<string, unknown> | null;
  @OneToOne(() => Product, (product) => product.seo)
  @JoinColumn({ name: 'entity_id', referencedColumnName: 'id' })
  product: Product | null;
  @OneToOne(() => Category, (category) => category.seo)
  category: Category | null;
  @OneToOne(() => BlogPost, (post) => post.seo) blogPost: BlogPost | null;
  @OneToOne(() => BlogCategory, (category) => category.seo)
  blogCategory: BlogCategory | null;
  @OneToOne(() => Page, (page) => page.seo) page: Page | null;
}
