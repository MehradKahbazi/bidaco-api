import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { UserRole } from '../../users/enums/user-role.enum';
import { PermissionsService } from '../../permissions/permissions.service';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { AuthenticatedRequest } from '../interfaces/authenticated-user.interface';
import { PermissionCode } from '../../permissions/permission-catalog';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissionsService: PermissionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<
      PermissionCode[]
    >(PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);

    if (!requiredPermissions?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    const user = request.authUser;

    if (!user) {
      throw new ForbiddenException(
        'دسترسی کافی برای انجام این عملیات را ندارید',
      );
    }

    // ADMIN has unrestricted access to permission-protected routes.
    if (user.role === UserRole.ADMIN) {
      return true;
    }

    // Only STAFF can use individually assigned permissions.
    if (user.role !== UserRole.STAFF) {
      throw new ForbiddenException(
        'دسترسی کافی برای انجام این عملیات را ندارید',
      );
    }

    const permissions = await Promise.all(
      requiredPermissions.map((permission) =>
        this.permissionsService.hasPermission(user.id, permission),
      ),
    );

    if (permissions.some((hasPermission) => !hasPermission)) {
      throw new ForbiddenException(
        'دسترسی کافی برای انجام این عملیات را ندارید',
      );
    }

    return true;
  }
}
