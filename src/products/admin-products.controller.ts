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
import { AdminProductsService } from './admin-products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { AdminProductsQueryDto } from './dto/admin-products-query.dto';

/**
 * Exposes administrative endpoints for product management.
 *
 * Every endpoint requires its corresponding product permission.
 * Authentication and permission enforcement are handled by the
 * application's global guards.
 */
@Controller('admin/products')
export class AdminProductsController {
  constructor(private readonly adminProductsService: AdminProductsService) {}

  /**
   * Returns a paginated list of products for the admin panel.
   *
   * Required permission: `products.read`.
   *
   * @param query Pagination, search, and filtering parameters.
   * @returns Paginated administrative product data.
   */
  @Get()
  @Permissions('products.read')
  findPage(@Query() query: AdminProductsQueryDto) {
    return this.adminProductsService.findPage(query);
  }

  /**
   * Returns a product and its administrative relations.
   *
   * Required permission: `products.read`.
   *
   * @param id Product identifier from the route.
   * @returns The requested product.
   */
  @Get(':id')
  @Permissions('products.read')
  findById(@Param('id', ParseIntPipe) id: number) {
    return this.adminProductsService.findById(id);
  }

  /**
   * Creates a product.
   *
   * Required permission: `products.create`.
   *
   * @param dto Product creation payload.
   * @returns The created product.
   */
  @Post()
  @Permissions('products.create')
  create(@Body() dto: CreateProductDto) {
    return this.adminProductsService.create(dto);
  }

  /**
   * Updates a product and any nested sections included in the payload.
   *
   * Required permission: `products.update`.
   *
   * @param id Product identifier from the route.
   * @param dto Partial product update payload.
   * @returns The updated product.
   */
  @Patch(':id')
  @Permissions('products.update')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProductDto) {
    return this.adminProductsService.update(id, dto);
  }

  /**
   * Soft-deletes a product.
   *
   * Required permission: `products.delete`.
   *
   * @param id Product identifier from the route.
   * @returns The deleted product identifier.
   */
  @Delete(':id')
  @Permissions('products.delete')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.adminProductsService.remove(id);
  }
}
