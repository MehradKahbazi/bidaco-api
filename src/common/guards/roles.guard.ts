import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { UserRole } from '../../users/enums/user-role.enum';
import { ROLES_KEY } from '../decorators/roles.decorator';

/**
 * Represents the authenticated user data required by the roles guard.
 */
interface AuthenticatedRequestUser {
  /**
   * Role extracted from the validated JWT payload.
   */
  role?: UserRole;
}

/**
 * Represents the HTTP request properties required by the roles guard.
 */
interface AuthenticatedRequest {
  /**
   * User populated by the authentication guard.
   */
  user?: AuthenticatedRequestUser;
}

/**
 * Enforces role-based authorization after authentication has populated
 * `request.user`.
 *
 * Authentication is handled separately by JwtAuthGuard. This guard only
 * determines whether the authenticated user has one of the roles required
 * by the current route.
 *
 * @class RolesGuard
 */
@Injectable()
export class RolesGuard implements CanActivate {
  /**
   * Creates a role authorization guard.
   *
   * @param reflector NestJS metadata reflector used to read route and
   * controller role requirements.
   */
  constructor(private readonly reflector: Reflector) {}

  /**
   * Determines whether the authenticated user has sufficient permissions.
   *
   * Routes without `@Roles()` metadata are allowed.
   *
   * @param context Current NestJS execution context.
   * @returns `true` when access is allowed.
   *
   * @throws ForbiddenException When authentication did not populate a user
   * or the authenticated user does not have a required role.
   */
  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    const user = request.user;

    if (!user?.role) {
      throw new ForbiddenException(
        'دسترسی کافی برای انجام این عملیات را ندارید',
      );
    }

    if (!requiredRoles.includes(user.role)) {
      throw new ForbiddenException(
        'دسترسی کافی برای انجام این عملیات را ندارید',
      );
    }

    return true;
  }
}
