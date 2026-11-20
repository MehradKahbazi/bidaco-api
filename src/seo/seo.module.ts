import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Product } from '../products/entities/product.entity';
import { SeoMetadata } from './entities/seo-metadata.entity';
import { UrlRedirect } from './entities/url-redirect.entity';

import { SeoController } from './seo.controller';
import { SeoPublicController } from './seo-public.controller';
import { SeoService } from './seo.service';

/**
 * Registers SEO metadata management and URL redirect functionality.
 *
 * The module provides two separate HTTP interfaces:
 *
 * - SeoController:
 *   Permission-protected administrative endpoints for managing product SEO
 *   metadata and URL redirects.
 *
 * - SeoPublicController:
 *   Public read-only endpoints used by the storefront to resolve incoming
 *   URLs against the active redirect registry.
 *
 * SeoService contains the shared business logic used by both controllers.
 * TypeORM repositories are registered locally so the SEO feature can access
 * product metadata and redirect records without coupling its controllers
 * directly to database operations.
 *
 * @class SeoModule
 */
@Module({
  imports: [TypeOrmModule.forFeature([Product, SeoMetadata, UrlRedirect])],
  controllers: [SeoController, SeoPublicController],
  providers: [SeoService],
  exports: [SeoService],
})
export class SeoModule {}
