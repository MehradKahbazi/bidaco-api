import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { BlogPost } from './blog-post.entity';
@Entity('blog_post_media')
/**
 * Associates media with a blog post and preserves its presentation order.
 */
export class BlogPostMedia extends AppBaseEntity {
  @ManyToOne(() => BlogPost, (post) => post.media, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'post_id' })
  post: BlogPost;
  @Column({ length: 1000 }) url: string;
  @Column({ type: 'varchar', length: 500, nullable: true }) alt: string | null;
  @Column({ type: 'varchar', length: 500, nullable: true }) caption:
    string | null;
  @Column({ name: 'sort_order', default: 0 }) sortOrder: number;
}
