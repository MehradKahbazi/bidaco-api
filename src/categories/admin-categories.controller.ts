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
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { Permissions } from '../common/decorators/permissions.decorator';

import { AdminCategoriesService } from './admin-categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { PositiveCategoryIdPipe } from './pipes/positive-category-id.pipe';

/**
 * Exposes authenticated category management endpoints.
 *
 * @remarks
 * Every endpoint requires its corresponding category permission.
 * Authentication and permission guards are registered globally.
 */
@ApiTags('Admin Categories')
@ApiBearerAuth('access-token')
@Controller('admin/categories')
export class AdminCategoriesController {
  /**
   * Creates the administrator category controller.
   *
   * @param adminCategoriesService - Category management service.
   */
  constructor(
    private readonly adminCategoriesService: AdminCategoriesService,
  ) {}

  /**
   * Retrieves all categories, including inactive categories.
   *
   * @returns All categories.
   */
  @Get()
  @Permissions('categories.read')
  @ApiOperation({ summary: 'Get all categories for administration' })
  findAll() {
    return this.adminCategoriesService.findAll();
  }

  /**
   * Retrieves one category by identifier.
   *
   * @param id - Category identifier.
   * @returns Category details.
   */
  @Get(':id')
  @Permissions('categories.read')
  @ApiOperation({ summary: 'Get category details for administration' })
  @ApiParam({ name: 'id', type: Number })
  findOne(@Param('id', ParseIntPipe, PositiveCategoryIdPipe) id: number) {
    return this.adminCategoriesService.findOne(id);
  }

  /**
   * Creates a new category.
   *
   * @param dto - Category creation data.
   * @returns The created category.
   */
  @Post()
  @Permissions('categories.create')
  @ApiOperation({ summary: 'Create a category' })
  create(@Body() dto: CreateCategoryDto) {
    return this.adminCategoriesService.create(dto);
  }

  /**
   * Updates an existing category.
   *
   * @param id - Category identifier.
   * @param dto - Fields to update.
   * @returns The updated category.
   */
  @Patch(':id')
  @Permissions('categories.update')
  @ApiOperation({ summary: 'Update a category' })
  @ApiParam({ name: 'id', type: Number })
  update(
    @Param('id', ParseIntPipe, PositiveCategoryIdPipe) id: number,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.adminCategoriesService.update(id, dto);
  }

  /**
   * Soft-deletes a category that has no products or child categories.
   *
   * @param id - Category identifier.
   * @returns Deletion confirmation.
   */
  @Delete(':id')
  @Permissions('categories.delete')
  @ApiOperation({ summary: 'Soft-delete an empty category' })
  @ApiParam({ name: 'id', type: Number })
  remove(@Param('id', ParseIntPipe, PositiveCategoryIdPipe) id: number) {
    return this.adminCategoriesService.remove(id);
  }
}
