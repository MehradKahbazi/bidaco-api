import { Column, Entity, Index, OneToMany } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { CatalogItem } from './catalog-item.entity';
@Entity('catalogs')
@Index(['slug'], { unique: true })
@Index(['active', 'publishedAt'])
/**
 * Represents a published or draft catalog document and its items.
 */
export class Catalog extends AppBaseEntity {
  @Column({ length: 250 }) title: string;
  @Column({ length: 270, unique: true }) slug: string;
  @Column({ type: 'text', nullable: true }) description: string | null;
  @Column({
    name: 'cover_image',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  coverImage: string | null;
  @Column({ name: 'pdf_url', type: 'varchar', length: 1000, nullable: true })
  pdfUrl: string | null;
  @Column({ type: 'varchar', length: 50, nullable: true }) version:
    string | null;
  @Column({ default: true }) active: boolean;
  @Column({
    name: 'published_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  publishedAt: Date | null;
  @Column({ name: 'sort_order', default: 0 }) sortOrder: number;
  @OneToMany(() => CatalogItem, 'catalog')
  items: CatalogItem[];
}
