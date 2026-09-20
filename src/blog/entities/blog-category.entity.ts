import { Column, Entity, Index, ManyToMany, OneToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { BlogPost } from './blog-post.entity';
import { SeoMetadata } from '../../seo/entities/seo-metadata.entity';
@Entity('blog_categories')
@Index(['slug'], { unique: true })
/**
 * Represents a category used to organize blog posts.
 */
export class BlogCategory extends AppBaseEntity {
  @Column({ length: 200 }) name: string;
  @Column({ length: 220, unique: true }) slug: string;
  @Column({ type: 'text', nullable: true }) description: string | null;
  @Column({ type: 'varchar', length: 500, nullable: true }) image:
    string | null;
  @Column({ default: true }) active: boolean;
  @ManyToMany(() => BlogPost, (post) => post.categories) posts: BlogPost[];
  @OneToOne(() => SeoMetadata, (seo) => seo.blogCategory)
  seo: SeoMetadata | null;
}
