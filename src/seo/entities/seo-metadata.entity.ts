import { Column, Entity, Unique } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { SeoEntityType } from '../enums/seo-entity-type.enum';

@Entity('seo_metadata')
@Unique(['entityType', 'entityId'])
/**
 * Stores search-engine and social metadata associated with a content entity.
 *
 * The target entity is represented polymorphically through
 * `entityType` + `entityId`.
 */
export class SeoMetadata extends AppBaseEntity {
  @Column({ name: 'entity_type', type: 'enum', enum: SeoEntityType })
  entityType: SeoEntityType;

  @Column({ name: 'entity_id' })
  entityId: number;

  @Column({
    name: 'meta_title',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  metaTitle: string | null;

  @Column({
    name: 'meta_description',
    type: 'text',
    nullable: true,
  })
  metaDescription: string | null;

  @Column({
    name: 'canonical_url',
    type: 'varchar',
    length: 2048,
    nullable: true,
  })
  canonicalUrl: string | null;

  @Column({
    name: 'og_title',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  ogTitle: string | null;

  @Column({
    name: 'og_description',
    type: 'text',
    nullable: true,
  })
  ogDescription: string | null;

  @Column({
    name: 'og_image',
    type: 'varchar',
    length: 2048,
    nullable: true,
  })
  ogImage: string | null;

  @Column({
    name: 'twitter_title',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  twitterTitle: string | null;

  @Column({
    name: 'twitter_description',
    type: 'text',
    nullable: true,
  })
  twitterDescription: string | null;

  @Column({
    name: 'twitter_image',
    type: 'varchar',
    length: 2048,
    nullable: true,
  })
  twitterImage: string | null;

  @Column({ default: true })
  index: boolean;

  @Column({ default: true })
  follow: boolean;

  @Column({
    name: 'structured_data_override',
    type: 'json',
    nullable: true,
  })
  structuredDataOverride: Record<string, unknown> | null;
}
