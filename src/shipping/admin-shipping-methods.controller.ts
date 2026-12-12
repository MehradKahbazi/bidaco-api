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

import { AdminShippingMethodsService } from './admin-shipping-methods.service';
import { CreateShippingMethodDto } from './dto/create-shipping-method.dto';
import { UpdateShippingMethodDto } from './dto/update-shipping-method.dto';

/**
 * Exposes permission-protected shipping method management endpoints.
 */
@ApiTags('Admin Shipping Methods')
@ApiBearerAuth('access-token')
@Controller('admin/shipping-methods')
export class AdminShippingMethodsController {
  constructor(
    private readonly adminShippingMethodsService: AdminShippingMethodsService,
  ) {}

  /**
   * Retrieves all shipping methods.
   *
   * @returns All active and inactive shipping methods.
   */
  @Get()
  @Permissions('shipping.read')
  @ApiOperation({ summary: 'Get all shipping methods' })
  findAll() {
    return this.adminShippingMethodsService.findAll();
  }

  /**
   * Retrieves one shipping method.
   *
   * @param id - Shipping method identifier.
   * @returns Shipping method details.
   */
  @Get(':id')
  @Permissions('shipping.read')
  @ApiOperation({ summary: 'Get shipping method details' })
  @ApiParam({ name: 'id', type: Number })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.adminShippingMethodsService.findOne(id);
  }

  /**
   * Creates a shipping method.
   *
   * @param dto - Shipping method creation data.
   * @returns The created shipping method.
   */
  @Post()
  @Permissions('shipping.create')
  @ApiOperation({ summary: 'Create a shipping method' })
  create(@Body() dto: CreateShippingMethodDto) {
    return this.adminShippingMethodsService.create(dto);
  }

  /**
   * Updates a shipping method.
   *
   * @param id - Shipping method identifier.
   * @param dto - Fields to update.
   * @returns The updated shipping method.
   */
  @Patch(':id')
  @Permissions('shipping.update')
  @ApiOperation({ summary: 'Update a shipping method' })
  @ApiParam({ name: 'id', type: Number })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateShippingMethodDto,
  ) {
    return this.adminShippingMethodsService.update(id, dto);
  }

  /**
   * Soft-deletes an unused shipping method.
   *
   * @param id - Shipping method identifier.
   * @returns Deletion confirmation.
   */
  @Delete(':id')
  @Permissions('shipping.delete')
  @ApiOperation({ summary: 'Delete an unused shipping method' })
  @ApiParam({ name: 'id', type: Number })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.adminShippingMethodsService.remove(id);
  }
}
