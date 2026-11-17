import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../users/enums/user-role.enum';

import { PERMISSION_CODES } from './permission-catalog';
import { PermissionsService } from './permissions.service';
import { ReplaceUserPermissionsDto } from './dto/replace-user-permissions.dto';

@ApiTags('Permissions')
@ApiBearerAuth('access-token')
@Roles(UserRole.ADMIN)
@Controller('permissions')
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  @Get('catalog')
  @ApiOperation({
    summary: 'Get available permission catalog',
  })
  getCatalog() {
    return {
      permissions: PERMISSION_CODES,
    };
  }

  @Get('users/:userId')
  @ApiOperation({
    summary: 'Get STAFF user permissions',
  })
  getUserPermissions(@Param('userId', ParseIntPipe) userId: number) {
    return this.permissionsService.getUserPermissions(userId);
  }

  @Put('users/:userId')
  @ApiOperation({
    summary: 'Replace STAFF user permissions',
  })
  replaceUserPermissions(
    @Param('userId', ParseIntPipe) userId: number,
    @CurrentUser('sub') grantedBy: number,
    @Body() dto: ReplaceUserPermissionsDto,
  ) {
    return this.permissionsService.replaceUserPermissions(
      userId,
      dto.permissionCodes,
      grantedBy,
    );
  }
}
