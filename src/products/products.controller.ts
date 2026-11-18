import { Controller, Get, Param, Query } from '@nestjs/common';

import { Public } from '../common/decorators/public.decorator';
import { ProductsQueryDto } from './dto/products-query.dto';
import { ProductsService } from './products.service';

/**
 * Exposes public product listing and detail endpoints.
 *
 * All routes in this controller are accessible without JWT authentication.
 */
@Public()
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  /**
   * Returns a paginated list of active products.
   *
   * Query parameters:
   * - page: requested page number.
   * - limit: number of products per page.
   * - inStock: whether to include only products with available stock.
   *
   * @param filters Validated query parameters.
   * @returns Paginated product response.
   */
  @Get()
  async findAll(@Query() filters: ProductsQueryDto) {
    const result = await this.productsService.findAll(filters);

    return {
      success: true,
      data: result.items,
      meta: result.meta,
    };
  }

  /**
   * Returns featured active products.
   *
   * This route is declared before the dynamic slug route to ensure
   * the word "featured" is not interpreted as a product slug.
   *
   * @param filters Validated query parameters.
   * @returns Paginated featured product response.
   */
  @Get('featured')
  async findFeatured(@Query() filters: ProductsQueryDto) {
    const result = await this.productsService.findFeatured(filters);

    return {
      success: true,
      data: result.items,
      meta: result.meta,
    };
  }

  /**
   * Returns active products assigned to the specified category.
   *
   * @param slug Category slug.
   * @param filters Validated query parameters.
   * @returns Paginated category product response.
   */
  @Get('category/:slug')
  async findByCategory(
    @Param('slug') slug: string,
    @Query() filters: ProductsQueryDto,
  ) {
    const result = await this.productsService.findByCategory(slug, filters);

    return {
      success: true,
      data: result.items,
      meta: result.meta,
    };
  }

  /**
   * Returns the public details of one active product.
   *
   * @param slug Product slug.
   * @returns Product detail response.
   */
  @Get(':slug')
  async findBySlug(@Param('slug') slug: string) {
    const product = await this.productsService.findBySlug(slug);

    return {
      success: true,
      data: product,
      meta: null,
    };
  }
}
