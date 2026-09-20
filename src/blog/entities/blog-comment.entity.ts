import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { BlogPost } from './blog-post.entity';
import { User } from '../../users/entities/user.entity';
import { CommentStatus } from '../enums/comment-status.enum';
@Entity('blog_comments')
@Index(['post', 'status'])
/**
 * Represents a user or guest comment awaiting moderation or publication.
 */
export class BlogComment extends AppBaseEntity {
  @ManyToOne(() => BlogPost, (post) => post.comments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'post_id' })
  post: BlogPost;
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'user_id' })
  user: User | null;
  @Column({ length: 200 }) name: string;
  @Column({ type: 'varchar', length: 255, nullable: true }) email:
    string | null;
  @Column({ type: 'text' }) content: string;
  @Column({ type: 'enum', enum: CommentStatus, default: CommentStatus.PENDING })
  status: CommentStatus;
}
