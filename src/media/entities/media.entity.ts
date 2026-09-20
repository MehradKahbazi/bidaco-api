import { Column, Entity, OneToMany } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { ProductMedia } from './product-media.entity';

@Entity('media')
/**
 * Stores a reusable media asset and its file metadata.
 */
export class Media extends AppBaseEntity {
  @Column({ length: 1000 }) path: string;
  @Column({ name: 'mime_type', type: 'varchar', length: 100, nullable: true })
  mimeType: string | null;
  @Column({ type: 'int', nullable: true }) width: number | null;
  @Column({ type: 'int', nullable: true }) height: number | null;
  @Column({ type: 'bigint', nullable: true }) size: number | null;
  @OneToMany(() => ProductMedia, (item) => item.media)
  productMedia: ProductMedia[];
}
