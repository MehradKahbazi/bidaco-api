import { Column, Entity, Index, Unique } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
@Entity('search_index')
@Index(['entityType', 'searchable'])
@Unique(['entityType', 'entityId'])
/**
 * Stores searchable text and denormalized resource identity for discovery.
 */
export class SearchIndex extends AppBaseEntity {
  @Column({ name: 'entity_type', length: 50 }) entityType: string;
  @Column({ name: 'entity_id' }) entityId: number;
  @Column({ length: 500 }) title: string;
  @Column({ type: 'longtext', nullable: true }) content: string | null;
  @Column({ type: 'text', nullable: true }) keywords: string | null;
  @Column({ default: true }) searchable: boolean;
}
