import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';

import { Public } from '../common/decorators/public.decorator';
import { CategoriesService } from './categories.service';

/**
 * Exposes read-only category endpoints for the public storefront.
 *
 * @remarks
 * All routes are public and return active categories only.
 *
 * @see CategoriesService
 */
@ApiTags('Categories')
@Public()
@Controller('categories')
export class CategoriesController {
  /**
   * Creates the public categories controller.
   *
   * @param categoriesService - Service responsible for category queries.
   */
  constructor(private readonly categoriesService: CategoriesService) {}

  /**
   * Retrieves all active categories as a flat list.
   *
   * @returns Active category collection.
   *
   * @example
   * GET /api/v1/categories
   */
  @Get()
  @ApiOperation({
    summary: 'Get all active categories',
    description: 'Returns all active categories as a flat collection.',
  })
  findAll() {
    return this.categoriesService.findAll();
  }

  /**
   * Retrieves active categories in a hierarchical tree.
   *
   * @returns Root categories with their active descendants.
   *
   * @example
   * GET /api/v1/categories/tree
   */
  @Get('tree')
  @ApiOperation({
    summary: 'Get category tree',
    description: 'Returns active categories in a hierarchical structure.',
  })
  findTree() {
    return this.categoriesService.findTree();
  }

  /**
   * Retrieves an active category by its slug.
   *
   * @param slug - URL-friendly category identifier.
   * @returns Category details, active parent, and direct active children.
   *
   * @example
   * GET /api/v1/categories/office-paper
   */
  @Get(':slug')
  @ApiOperation({
    summary: 'Get category by slug',
    description:
      'Returns one active category with its active parent and direct children.',
  })
  @ApiParam({
    name: 'slug',
    description: 'URL-friendly category identifier',
    example: 'office-paper',
  })
  findOneBySlug(@Param('slug') slug: string) {
    return this.categoriesService.findOneBySlug(slug);
  }
}
