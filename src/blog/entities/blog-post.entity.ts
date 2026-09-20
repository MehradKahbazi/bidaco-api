import {
  Column,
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
import { BlogPostStatus } from '../enums/blog-post-status.enum';
import { User } from '../../users/entities/user.entity';
import { BlogCategory } from './blog-category.entity';
import { BlogTag } from './blog-tag.entity';
import { BlogPostMedia } from './blog-post-media.entity';
import { BlogComment } from './blog-comment.entity';
import { SeoMetadata } from '../../seo/entities/seo-metadata.entity';
@Entity('blog_posts')
@Index(['slug'], { unique: true })
@Index(['status', 'publishedAt'])
@Index(['status', 'createdAt'])
@Index(['author'])
/**
 * Represents authored blog content, publishing state, taxonomy, and media.
 */
export class BlogPost extends AppBaseEntity {
  @Column({ length: 250 }) title: string;
  @Column({ length: 270, unique: true }) slug: string;
  @Column({ type: 'text', nullable: true }) excerpt: string | null;
  @Column({ type: 'longtext' }) content: string;
  @Column({ type: 'enum', enum: BlogPostStatus, default: BlogPostStatus.DRAFT })
  status: BlogPostStatus;
  @Column({
    name: 'featured_image',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  featuredImage: string | null;
  @Column({
    name: 'featured_image_alt',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  featuredImageAlt: string | null;
  @Column({
    name: 'published_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  publishedAt: Date | null;
  @Column({ name: 'view_count', default: 0 }) viewCount: number;
  @Column({ name: 'reading_time', type: 'int', nullable: true }) readingTime:
    number | null;
  @ManyToOne(() => User, (user) => user.blogPosts, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'author_id' })
  author: User | null;
  @ManyToMany(() => BlogCategory, (category) => category.posts)
  @JoinTable({
    name: 'blog_post_categories',
    joinColumn: { name: 'post_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'category_id', referencedColumnName: 'id' },
  })
  categories: BlogCategory[];
  @ManyToMany(() => BlogTag, (tag) => tag.posts)
  @JoinTable({
    name: 'blog_post_tags',
    joinColumn: { name: 'post_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'tag_id', referencedColumnName: 'id' },
  })
  tags: BlogTag[];
  @OneToMany(() => BlogPostMedia, (media) => media.post) media: BlogPostMedia[];
  @OneToMany(() => BlogComment, (comment) => comment.post)
  comments: BlogComment[];
  @OneToOne(() => SeoMetadata, (seo) => seo.blogPost) seo: SeoMetadata | null;
}
