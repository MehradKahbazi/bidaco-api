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

  /**
   * Returns the permissions assigned to the authenticated user.
   *
   * ADMIN users receive an empty list because they have unrestricted
   * access to permission-protected administrative routes.
   *
   * @param userId Authenticated user identifier.
   * @returns Permission codes assigned to the current user.
   */
  @Get('me')
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  @ApiOperation({
    summary: 'Get current user permissions',
  })
  getCurrentUserPermissions(@CurrentUser('sub') userId: number) {
    return this.permissionsService.getUserPermissions(userId);
  }

  /**
   * Returns the available application permission catalog.
   *
   * @returns Registered permission codes.
   */
  @Get('catalog')
  @ApiOperation({
    summary: 'Get available permission catalog',
  })
  getCatalog() {
    return {
      permissions: PERMISSION_CODES,
    };
  }

  /**
   * Retrieves the permissions assigned to a STAFF user.
   *
   * @param userId Target user identifier.
   * @returns Assigned permission codes.
   */
  @Get('users/:userId')
  @ApiOperation({
    summary: 'Get STAFF user permissions',
  })
  getUserPermissions(@Param('userId', ParseIntPipe) userId: number) {
    return this.permissionsService.getUserPermissions(userId);
  }

  /**
   * Replaces all permissions assigned to a STAFF user.
   *
   * @param userId Target user identifier.
   * @param grantedBy Authenticated administrator identifier.
   * @param dto New permission codes.
   * @returns Updated permission codes.
   */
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
