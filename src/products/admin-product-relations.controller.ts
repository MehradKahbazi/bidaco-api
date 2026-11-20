import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';

import { Permissions } from '../common/decorators/permissions.decorator';
import { CreateProductRelationDto } from './dto/create-product-relation.dto';
import { UpdateProductRelationDto } from './dto/update-product-relation.dto';
import { AdminProductRelationsService } from './admin-product-relations.service';

/**
 * Exposes permission-protected administrative operations for product
 * relationships.
 *
 * All routes are scoped to a source product. Relationships are directed,
 * and creating a relationship does not automatically create its reverse.
 *
 * Required permissions:
 * - products.read for listing relationships.
 * - products.update for creating, updating, and deleting relationships.
 *
 * @class AdminProductRelationsController
 */
@Controller('admin/products/:productId/relations')
export class AdminProductRelationsController {
  constructor(
    private readonly adminProductRelationsService: AdminProductRelationsService,
  ) {}

  /**
   * Returns all outgoing relationships for a product.
   *
   * Required permission: `products.read`.
   *
   * @param productId Source product identifier.
   * @returns Outgoing relationships grouped by their type in the response.
   */
  @Get()
  @Permissions('products.read')
  findAll(@Param('productId', ParseIntPipe) productId: number) {
    return this.adminProductRelationsService.findAll(productId);
  }

  /**
   * Creates a directed relationship from the route product to another
   * active product.
   *
   * Required permission: `products.update`.
   *
   * @param productId Source product identifier.
   * @param dto Target product, relationship type, and display order.
   * @returns The created or recovered relationship.
   */
  @Post()
  @Permissions('products.update')
  create(
    @Param('productId', ParseIntPipe) productId: number,
    @Body() dto: CreateProductRelationDto,
  ) {
    return this.adminProductRelationsService.create(productId, dto);
  }

  /**
   * Updates the relationship type or display order.
   *
   * Required permission: `products.update`.
   *
   * @param productId Source product identifier.
   * @param relationId Relationship identifier.
   * @param dto Mutable relationship fields.
   * @returns The updated relationship.
   */
  @Patch(':relationId')
  @Permissions('products.update')
  update(
    @Param('productId', ParseIntPipe) productId: number,
    @Param('relationId', ParseIntPipe) relationId: number,
    @Body() dto: UpdateProductRelationDto,
  ) {
    return this.adminProductRelationsService.update(productId, relationId, dto);
  }

  /**
   * Soft-deletes a relationship owned by the route product.
   *
   * Required permission: `products.update`.
   *
   * @param productId Source product identifier.
   * @param relationId Relationship identifier.
   * @returns The deleted relationship identifier.
   */
  @Delete(':relationId')
  @Permissions('products.update')
  remove(
    @Param('productId', ParseIntPipe) productId: number,
    @Param('relationId', ParseIntPipe) relationId: number,
  ) {
    return this.adminProductRelationsService.remove(productId, relationId);
  }
}
