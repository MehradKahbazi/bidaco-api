import { Controller, Get, Query } from '@nestjs/common';

import { Public } from '../common/decorators/public.decorator';
import { ResolveUrlRedirectQueryDto } from './dto/resolve-url-redirect-query.dto';
import { SeoService } from './seo.service';

/**
 * Exposes public SEO-related endpoints required by the storefront.
 *
 * Unlike SeoController, which contains administrative operations protected
 * by permission metadata, this controller provides read-only functionality
 * that can be consumed by public storefront requests.
 *
 * All routes in this controller are explicitly marked as public so they
 * bypass the application's global JWT and current-user guards.
 *
 * @class SeoPublicController
 */
@Controller('seo')
export class SeoPublicController {
  /**
   * Creates the public SEO controller.
   *
   * @param seoService Handles redirect lookup and SEO-related persistence.
   */
  constructor(private readonly seoService: SeoService) {}

  /**
   * Resolves a storefront path against the active redirect registry.
   *
   * The endpoint is intended for server-side storefront integration. It
   * allows the storefront to determine whether an incoming path has a
   * configured redirect before rendering the requested page.
   *
   * Only active redirect records are returned. Soft-deleted redirect records
   * are excluded automatically by TypeORM.
   *
   * @param query Validated path query parameter.
   * @returns An object containing `found: true`, `toPath`, and `statusCode`
   * when a redirect exists; otherwise `{ found: false }`.
   */
  @Get('redirects/resolve')
  @Public()
  resolveRedirect(@Query() query: ResolveUrlRedirectQueryDto) {
    return this.seoService.resolveRedirect(query.path);
  }
}
