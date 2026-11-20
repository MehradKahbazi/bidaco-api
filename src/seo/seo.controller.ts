import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';

import { Permissions } from '../common/decorators/permissions.decorator';

import { SeoService } from './seo.service';
import { UpdateProductSeoDto } from './dto/update-product-seo.dto';
import { CreateUrlRedirectDto } from './dto/create-url-redirect.dto';
import { UpdateUrlRedirectDto } from './dto/update-url-redirect.dto';
import { UrlRedirectQueryDto } from './dto/url-redirect-query.dto';

/**
 * Exposes administrative endpoints for product SEO metadata and URL redirects.
 *
 * All routes in this controller are under `/admin/seo` and are protected
 * through the existing application permission system.
 *
 * Authorization policy:
 *
 * - `seo.read`: allows retrieving product SEO metadata and listing redirects.
 * - `seo.update`: allows modifying product SEO metadata and managing redirects.
 *
 * Authentication and permission enforcement are handled by the application's
 * existing guards and the `Permissions` decorator.
 */
@Controller('admin/seo')
export class SeoController {
  /**
   * Creates the SEO controller.
   *
   * @param seoService Service responsible for SEO and redirect business logic.
   */
  constructor(private readonly seoService: SeoService) {}

  /**
   * Retrieves SEO metadata for a product.
   *
   * If the product exists but does not yet have custom SEO metadata, the
   * service returns a default metadata object without inserting a database row.
   *
   * @param id Numeric product ID parsed from the route parameter.
   * @returns Persisted SEO metadata or default metadata values.
   */
  @Get('products/:id')
  @Permissions('seo.read')
  getProductSeo(@Param('id', ParseIntPipe) id: number) {
    return this.seoService.getProductSeo(id);
  }

  /**
   * Creates or partially updates SEO metadata for a product.
   *
   * Only properties explicitly provided in the request are modified.
   * Nullable fields can be cleared by sending `null`.
   *
   * @param id Numeric product ID parsed from the route parameter.
   * @param dto Validated SEO metadata payload.
   * @returns The persisted SEO metadata entity.
   */
  @Patch('products/:id')
  @Permissions('seo.update')
  updateProductSeo(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductSeoDto,
  ) {
    return this.seoService.updateProductSeo(id, dto);
  }

  /**
   * Retrieves a paginated list of URL redirects.
   *
   * Supports optional search across both source and destination paths.
   *
   * @param query Validated pagination and search parameters.
   * @returns Redirect records and pagination metadata.
   */
  @Get('redirects')
  @Permissions('seo.read')
  findRedirects(@Query() query: UrlRedirectQueryDto) {
    return this.seoService.findRedirects(query);
  }

  /**
   * Creates a manually managed URL redirect.
   *
   * The service validates internal paths, source uniqueness, and redirect
   * cycle safety before persisting the new record.
   *
   * @param dto Validated redirect creation payload.
   * @returns The newly created redirect entity.
   */
  @Post('redirects')
  @Permissions('seo.update')
  createRedirect(@Body() dto: CreateUrlRedirectDto) {
    return this.seoService.createRedirect(dto);
  }

  /**
   * Updates an existing URL redirect.
   *
   * The resulting redirect configuration is validated as a whole to ensure
   * that changes do not introduce duplicate source paths or redirect cycles.
   *
   * @param id Numeric redirect ID parsed from the route parameter.
   * @param dto Partial redirect update payload.
   * @returns The updated redirect entity.
   */
  @Patch('redirects/:id')
  @Permissions('seo.update')
  updateRedirect(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUrlRedirectDto,
  ) {
    return this.seoService.updateRedirect(id, dto);
  }

  /**
   * Soft-deletes a URL redirect.
   *
   * The record remains in the database but is excluded from normal active
   * redirect queries.
   *
   * @param id Numeric redirect ID parsed from the route parameter.
   * @returns The service's deletion result.
   */
  @Delete('redirects/:id')
  @Permissions('seo.update')
  removeRedirect(@Param('id', ParseIntPipe) id: number) {
    return this.seoService.removeRedirect(id);
  }
}
