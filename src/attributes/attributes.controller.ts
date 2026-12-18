import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';

import { Permissions } from '../common/decorators/permissions.decorator';
import { PositiveIdPipe } from '../common/pipes/positive-id.pipe';

import { AttributesService } from './attributes.service';

import { CreateAttributeDto } from './dto/create-attribute.dto';
import { UpdateAttributeDto } from './dto/update-attribute.dto';
import { CreateAttributeValueDto } from './dto/create-attribute-value.dto';
import { UpdateAttributeValueDto } from './dto/update-attribute-value.dto';

/**
 * Administrative HTTP endpoints for managing catalog attributes.
 *
 * All routes are protected by the application's global authentication and
 * authorization guards. Each operation additionally requires the matching
 * permission.
 *
 * Attribute values are managed as nested resources because each value belongs
 * to exactly one parent attribute.
 *
 * Base route: /admin/attributes
 */
@Controller('admin/attributes')
export class AttributesController {
  constructor(
    /**
     * Service responsible for attribute validation and persistence.
     */
    private readonly attributesService: AttributesService,
  ) {}

  /**
   * Lists all attributes with their selectable values.
   *
   * Permission: attributes.read
   *
   * GET /admin/attributes
   */
  @Get()
  @Permissions('attributes.read')
  findAll() {
    return this.attributesService.findAll();
  }

  /**
   * Retrieves one attribute and its values.
   *
   * Permission: attributes.read
   *
   * GET /admin/attributes/:id
   */
  @Get(':id')
  @Permissions('attributes.read')
  findOne(@Param('id', PositiveIdPipe) id: number) {
    return this.attributesService.findOneResponse(id);
  }

  /**
   * Creates a new product or variant attribute.
   *
   * Permission: attributes.create
   *
   * POST /admin/attributes
   */
  @Post()
  @Permissions('attributes.create')
  create(@Body() dto: CreateAttributeDto) {
    return this.attributesService.create(dto);
  }

  /**
   * Partially updates an existing attribute.
   *
   * Permission: attributes.update
   *
   * PATCH /admin/attributes/:id
   */
  @Patch(':id')
  @Permissions('attributes.update')
  update(
    @Param('id', PositiveIdPipe) id: number,
    @Body() dto: UpdateAttributeDto,
  ) {
    return this.attributesService.update(id, dto);
  }

  /**
   * Deletes an attribute that has no remaining values or product references.
   *
   * The service performs dependency checks before soft deletion.
   *
   * Permission: attributes.delete
   *
   * DELETE /admin/attributes/:id
   */
  @Delete(':id')
  @Permissions('attributes.delete')
  remove(@Param('id', PositiveIdPipe) id: number) {
    return this.attributesService.remove(id);
  }

  /**
   * Creates a selectable value under the specified attribute.
   *
   * The parent attribute must use SELECT, MULTI_SELECT, or COLOR type.
   *
   * Permission: attributes.create
   *
   * POST /admin/attributes/:id/values
   */
  @Post(':id/values')
  @Permissions('attributes.create')
  createValue(
    @Param('id', PositiveIdPipe) id: number,
    @Body() dto: CreateAttributeValueDto,
  ) {
    return this.attributesService.createValue(id, dto);
  }

  /**
   * Partially updates a selectable value belonging to the specified
   * attribute.
   *
   * Both IDs are validated so a value cannot be updated through an
   * unrelated attribute route.
   *
   * Permission: attributes.update
   *
   * PATCH /admin/attributes/:id/values/:valueId
   */
  @Patch(':id/values/:valueId')
  @Permissions('attributes.update')
  updateValue(
    @Param('id', PositiveIdPipe) id: number,
    @Param('valueId', PositiveIdPipe) valueId: number,
    @Body() dto: UpdateAttributeValueDto,
  ) {
    return this.attributesService.updateValue(id, valueId, dto);
  }

  /**
   * Deletes a selectable value that is not referenced by any product or
   * variant.
   *
   * Permission: attributes.delete
   *
   * DELETE /admin/attributes/:id/values/:valueId
   */
  @Delete(':id/values/:valueId')
  @Permissions('attributes.delete')
  removeValue(
    @Param('id', PositiveIdPipe) id: number,
    @Param('valueId', PositiveIdPipe) valueId: number,
  ) {
    return this.attributesService.removeValue(id, valueId);
  }
}
