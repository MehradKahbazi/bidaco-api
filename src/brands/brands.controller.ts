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
import { PositiveIdPipe } from '../common/pipes/positive-id.pipe';

import { BrandsService } from './brands.service';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';

/**
 * Exposes permission-protected administrative endpoints for product brands.
 *
 * The global authentication and authorization guards protect these routes.
 * Each endpoint additionally declares the permission required to perform
 * its operation.
 *
 * Base route: /admin/brands
 */
@Controller('admin/brands')
export class BrandsController {
  /**
   * Creates the brands controller.
   *
   * @param brandsService - Service containing brand validation and persistence logic.
   */
  constructor(private readonly brandsService: BrandsService) {}

  /**
   * Lists all brands, including inactive brands.
   *
   * Inactive brands are included because the administration interface must
   * be able to display and reactivate them.
   *
   * Permission: brands.read
   *
   * GET /admin/brands
   */
  @Get()
  @Permissions('brands.read')
  findAll() {
    return this.brandsService.findAll();
  }

  /**
   * Retrieves a brand by its ID.
   *
   * Permission: brands.read
   *
   * GET /admin/brands/:id
   */
  @Get(':id')
  @Permissions('brands.read')
  findOne(@Param('id', ParseIntPipe, PositiveIdPipe) id: number) {
    return this.brandsService.findOneResponse(id);
  }

  /**
   * Creates a new brand.
   *
   * Permission: brands.create
   *
   * POST /admin/brands
   */
  @Post()
  @Permissions('brands.create')
  create(@Body() dto: CreateBrandDto) {
    return this.brandsService.create(dto);
  }

  /**
   * Partially updates an existing brand.
   *
   * Permission: brands.update
   *
   * PATCH /admin/brands/:id
   */
  @Patch(':id')
  @Permissions('brands.update')
  update(
    @Param('id', ParseIntPipe, PositiveIdPipe) id: number,
    @Body() dto: UpdateBrandDto,
  ) {
    return this.brandsService.update(id, dto);
  }

  /**
   * Soft-deletes a brand only when no products reference it.
   *
   * The service checks product dependencies before performing the deletion.
   *
   * Permission: brands.delete
   *
   * DELETE /admin/brands/:id
   */
  @Delete(':id')
  @Permissions('brands.delete')
  remove(@Param('id', ParseIntPipe, PositiveIdPipe) id: number) {
    return this.brandsService.remove(id);
  }
}
