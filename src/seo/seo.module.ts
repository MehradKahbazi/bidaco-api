import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Product } from '../products/entities/product.entity';
import { SeoMetadata } from './entities/seo-metadata.entity';
import { UrlRedirect } from './entities/url-redirect.entity';

import { SeoController } from './seo.controller';
import { SeoPublicController } from './seo-public.controller';
import { SeoPublicProductService } from './seo-public-product.service';
import { SeoService } from './seo.service';

/**
 * Registers SEO metadata management and URL redirect functionality.
 *
 * Administrative operations are protected by permission metadata.
 * Public operations expose only read-only storefront functionality.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Product, SeoMetadata, UrlRedirect])],
  controllers: [SeoController, SeoPublicController],
  providers: [SeoService, SeoPublicProductService],
  exports: [SeoService, SeoPublicProductService],
})
export class SeoModule {}
