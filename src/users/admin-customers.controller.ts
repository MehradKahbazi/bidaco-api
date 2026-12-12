import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from './enums/user-role.enum';
import { AdminCustomersQueryDto } from './dto/admin-customers-query.dto';
import { AdminCustomersService } from './admin-customers.service';

/**
 * Exposes administrative customer listing endpoints.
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
}
