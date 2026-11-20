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
import { AdminProductBundlesService } from './admin-product-bundles.service';
import { CreateProductBundleDto } from './dto/create-product-bundle.dto';
import { UpdateProductBundleDto } from './dto/update-product-bundle.dto';
import { AdminProductBundlesQueryDto } from './dto/admin-product-bundles-query.dto';

/**
 * Exposes administrative endpoints for fixed-price product bundles.
 *
 * Bundles have their own identity, slug, selling price, and fixed
 * composition. They are managed independently from ordinary products.
 *
 * Required permissions:
 * - products.read for listing and retrieving bundles.
 * - products.create for creating bundles.
 * - products.update for modifying bundles.
 * - products.delete for soft-deleting bundles.
 *
 * @class AdminProductBundlesController
 */
@Controller('admin/product-bundles')
export class AdminProductBundlesController {
  constructor(
    private readonly adminProductBundlesService: AdminProductBundlesService,
  ) {}

  /**
   * Returns a paginated list of bundles.
   *
   * Required permission: `products.read`.
   *
   * @param query Pagination, search, and activation filters.
   * @returns Paginated bundles and calculated availability.
   */
  @Get()
  @Permissions('products.read')
  findAll(@Query() query: AdminProductBundlesQueryDto) {
    return this.adminProductBundlesService.findAll(query);
  }

  /**
   * Returns one bundle with its fixed composition and availability.
   *
   * Required permission: `products.read`.
   *
   * @param id Bundle identifier.
   * @returns Bundle details.
   */
  @Get(':id')
  @Permissions('products.read')
  findById(@Param('id', ParseIntPipe) id: number) {
    return this.adminProductBundlesService.findById(id);
  }

  /**
   * Creates a fixed-price product bundle.
   *
   * Required permission: `products.create`.
   *
   * @param dto Bundle metadata and fixed variant composition.
   * @returns The created bundle.
   */
  @Post()
  @Permissions('products.create')
  create(@Body() dto: CreateProductBundleDto) {
    return this.adminProductBundlesService.create(dto);
  }

  /**
   * Updates bundle metadata, price, activation state, or composition.
   *
   * Required permission: `products.update`.
   *
   * @param id Bundle identifier.
   * @param dto Partial bundle update payload.
   * @returns The updated bundle.
   */
  @Patch(':id')
  @Permissions('products.update')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductBundleDto,
  ) {
    return this.adminProductBundlesService.update(id, dto);
  }

  /**
   * Soft-deletes a bundle and its item records.
   *
   * Required permission: `products.delete`.
   *
   * @param id Bundle identifier.
   * @returns Deletion confirmation.
   */
  @Delete(':id')
  @Permissions('products.delete')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.adminProductBundlesService.remove(id);
  }
}
