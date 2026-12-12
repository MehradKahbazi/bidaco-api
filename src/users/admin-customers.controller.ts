import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { Roles } from '../common/decorators/roles.decorator';

import { AdminCustomersService } from './admin-customers.service';
import { AdminCustomersQueryDto } from './dto/admin-customers-query.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UserRole } from './enums/user-role.enum';

/**
 * Exposes administrative customer listing, detail, and status endpoints.
 *
 * All endpoints require an authenticated ADMIN account.
 */
@ApiTags('Admin Customers')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/customers')
export class AdminCustomersController {
  constructor(private readonly adminCustomersService: AdminCustomersService) {}

  /**
   * Returns a paginated list of customers.
   *
   * @param query Search, filtering, and pagination parameters.
   * @returns Customer records and summary statistics.
   */
  @Get()
  @ApiOperation({ summary: 'Get paginated customers' })
  findPage(@Query() query: AdminCustomersQueryDto) {
    return this.adminCustomersService.findPage(query);
  }

  /**
   * Retrieves one customer with addresses and order history.
   *
   * @param id Customer identifier from the route.
   * @returns Customer profile, addresses, orders, and purchase statistics.
   */
  @Get(':id')
  @ApiOperation({ summary: 'Get customer details and order history' })
  findById(@Param('id', ParseIntPipe) id: number) {
    return this.adminCustomersService.findById(id);
  }

  /**
   * Updates the status of a customer account.
   *
   * @param id Customer identifier.
   * @param dto Requested account status.
   * @returns Updated customer information.
   */
  @Patch(':id/status')
  @ApiOperation({ summary: 'Update customer account status' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.adminCustomersService.updateStatus(id, dto);
  }
}
