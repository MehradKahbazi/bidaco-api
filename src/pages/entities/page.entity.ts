import { Column, Entity, Index, OneToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { SeoMetadata } from '../../seo/entities/seo-metadata.entity';
@Entity('pages')
@Index(['slug'], { unique: true })
/**
 * Represents a managed standalone content page.
 */
export class Page extends AppBaseEntity {
  @Column({ length: 250 }) title: string;
  @Column({ length: 270, unique: true }) slug: string;
  @Column({ type: 'longtext' }) content: string;
  @Column({ default: false }) published: boolean;
  @OneToOne(() => SeoMetadata, (seo) => seo.page) seo: SeoMetadata | null;
}
