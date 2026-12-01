import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';

import { Public } from '../common/decorators/public.decorator';
import { ResolveUrlRedirectQueryDto } from './dto/resolve-url-redirect-query.dto';
import { SeoPublicProductService } from './seo-public-product.service';
import { SeoService } from './seo.service';

/**
 * Exposes read-only SEO endpoints required by the public storefront.
 *
 * All routes are public and do not require administrative permissions.
 */
@Controller('seo')
export class SeoPublicController {
  constructor(
    private readonly seoService: SeoService,
    private readonly seoPublicProductService: SeoPublicProductService,
  ) {}

  /**
   * Resolves a storefront path against the active redirect registry.
   *
   * @param query - Redirect lookup parameters.
   * @returns Matching redirect or a not-found result.
   */
  @Get('redirects/resolve')
  @Public()
  resolveRedirect(@Query() query: ResolveUrlRedirectQueryDto) {
    return this.seoService.resolveRedirect(query.path);
  }

  /**
   * Retrieves public SEO metadata for an active product.
   *
   * @param id - Product identifier.
   * @returns SEO metadata safe for public storefront rendering.
   */
  @Get('products/:id')
  @Public()
  getProductSeo(@Param('id', ParseIntPipe) id: number) {
    return this.seoPublicProductService.getProductSeo(id);
  }
}
