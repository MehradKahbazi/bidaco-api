import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { Product } from '../products/entities/product.entity';
import { ProductStatus } from '../products/enums/product-status.enum';
import { SeoMetadata } from './entities/seo-metadata.entity';
import { SeoEntityType } from './enums/seo-entity-type.enum';

/**
 * Public SEO metadata exposed to the storefront.
 */
export interface PublicProductSeoMetadata {
  metaTitle: string | null;
  metaDescription: string | null;
  canonicalUrl: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  twitterTitle: string | null;
  twitterDescription: string | null;
  twitterImage: string | null;
  index: boolean;
  follow: boolean;
  structuredDataOverride: Record<string, unknown> | null;
}

/**
 * Provides read-only SEO metadata for publicly available products.
 *
 * Only active products can be queried through this service.
 */
@Injectable()
export class SeoPublicProductService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Retrieves SEO metadata for an active product.
   *
   * Products without custom SEO metadata receive default values.
   *
   * @param productId - Product identifier.
   * @returns Public SEO metadata.
   * @throws NotFoundException when the product is not publicly available.
   */
  async getProductSeo(productId: number): Promise<PublicProductSeoMetadata> {
    const product = await this.dataSource.getRepository(Product).findOne({
      where: {
        id: productId,
        status: ProductStatus.ACTIVE,
      },
      select: {
        id: true,
      },
    });

    if (!product) {
      throw new NotFoundException('Product was not found.');
    }

    const metadata = await this.dataSource.getRepository(SeoMetadata).findOne({
      where: {
        entityType: SeoEntityType.PRODUCT,
        entityId: productId,
      },
    });

    return {
      metaTitle: metadata?.metaTitle ?? null,
      metaDescription: metadata?.metaDescription ?? null,
      canonicalUrl: metadata?.canonicalUrl ?? null,
      ogTitle: metadata?.ogTitle ?? null,
      ogDescription: metadata?.ogDescription ?? null,
      ogImage: metadata?.ogImage ?? null,
      twitterTitle: metadata?.twitterTitle ?? null,
      twitterDescription: metadata?.twitterDescription ?? null,
      twitterImage: metadata?.twitterImage ?? null,
      index: metadata?.index ?? true,
      follow: metadata?.follow ?? true,
      structuredDataOverride: metadata?.structuredDataOverride ?? null,
    };
  }
}
