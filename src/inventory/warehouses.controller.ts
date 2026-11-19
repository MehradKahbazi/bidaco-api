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
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';
import { WarehousesService } from './warehouses.service';

/**
 * Provides the administrative HTTP API for managing warehouses.
 *
 * All routes in this controller are protected by the application's
 * global authentication and authorization guards.
 *
 * Each endpoint declares its required permission through the Permissions
 * decorator. The global PermissionsGuard evaluates these requirements
 * against the authenticated user's assigned permissions.
 *
 * The controller is responsible for HTTP concerns such as route
 * declarations, request parameter parsing, request body binding, and
 * permission metadata. Business rules and database operations are
 * delegated to WarehousesService.
 *
 * Base route:
 * /admin/warehouses
 *
 * Available operations:
 *
 * - GET /admin/warehouses: List warehouses.
 * - GET /admin/warehouses/:id: Retrieve one warehouse.
 * - POST /admin/warehouses: Create a warehouse.
 * - PATCH /admin/warehouses/:id: Update a warehouse.
 * - DELETE /admin/warehouses/:id: Soft-delete an unused warehouse.
 */
@Controller('admin/warehouses')
export class WarehousesController {
  /**
   * Creates an instance of the warehouse administration controller.
   *
   * @param warehousesService Service responsible for warehouse business logic.
   */
  constructor(private readonly warehousesService: WarehousesService) {}

  /**
   * Retrieves all warehouses that have not been soft-deleted.
   *
   * Both active and inactive warehouses are returned. The response is
   * ordered by warehouse name and then by database identifier.
   *
   * Required permission: warehouses.read
   *
   * @returns A list of warehouse entities.
   */
  @Get()
  @Permissions('warehouses.read')
  findAll() {
    return this.warehousesService.findAll();
  }

  /**
   * Retrieves a warehouse by its database identifier.
   *
   * The route parameter is parsed as an integer before being passed
   * to the service.
   *
   * Required permission: warehouses.read
   *
   * @param id Database identifier extracted from the URL.
   * @returns The matching warehouse entity.
   */
  @Get(':id')
  @Permissions('warehouses.read')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.warehousesService.findOne(id);
  }

  /**
   * Creates a new warehouse.
   *
   * The request body is validated through CreateWarehouseDto using the
   * application's global ValidationPipe.
   *
   * Required permission: warehouses.create
   *
   * @param dto Validated warehouse creation payload.
   * @returns The newly created warehouse entity.
   */
  @Post()
  @Permissions('warehouses.create')
  create(@Body() dto: CreateWarehouseDto) {
    return this.warehousesService.create(dto);
  }

  /**
   * Updates an existing warehouse.
   *
   * The operation supports partial updates. Only properties supplied in
   * the request body are modified.
   *
   * The warehouse identifier is parsed from the URL, while the update
   * payload is validated through UpdateWarehouseDto.
   *
   * Required permission: warehouses.update
   *
   * @param id Database identifier of the warehouse to update.
   * @param dto Validated partial update payload.
   * @returns The updated warehouse entity.
   */
  @Patch(':id')
  @Permissions('warehouses.update')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateWarehouseDto,
  ) {
    return this.warehousesService.update(id, dto);
  }

  /**
   * Soft-deletes a warehouse that is not referenced by inventory records.
   *
   * Deletion is rejected if stock records or movement history exist for
   * the requested warehouse. In that case, the caller should deactivate
   * the warehouse instead.
   *
   * Required permission: warehouses.delete
   *
   * @param id Database identifier of the warehouse to delete.
   * @returns An object containing the warehouse identifier and deletion status.
   */
  @Delete(':id')
  @Permissions('warehouses.delete')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.warehousesService.remove(id);
  }
}
