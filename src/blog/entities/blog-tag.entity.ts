import { Column, Entity, Index, ManyToMany } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { BlogPost } from './blog-post.entity';
@Entity('blog_tags')
@Index(['slug'], { unique: true })
/**
 * Represents a reusable tag assigned to blog posts.
 */
export class BlogTag extends AppBaseEntity {
  @Column({ length: 150 }) name: string;
  @Column({ length: 170, unique: true }) slug: string;
  @ManyToMany(() => BlogPost, (post) => post.tags) posts: BlogPost[];
}
