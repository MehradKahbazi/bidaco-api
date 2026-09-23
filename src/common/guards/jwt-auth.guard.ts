import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';

import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

/**
 * Protects routes that require an authenticated user.
 *
 * Public metadata is checked before delegating token extraction and
 * validation to the configured Passport JWT strategy.
 *
 * Routes decorated with `@Public()` bypass JWT authentication.
 *
 * @class JwtAuthGuard
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') implements CanActivate {
  /**
   * Creates the JWT authentication guard.
   *
   * @param reflector NestJS metadata reflector used to determine whether
   * the current route is public.
   */
  constructor(private readonly reflector: Reflector) {
    super();
  }

  /**
   * Determines whether the current request requires JWT authentication.
   *
   * Routes marked with `@Public()` bypass Passport authentication.
   * All other routes are delegated to the configured JWT Passport strategy.
   *
   * @param context Current NestJS execution context.
   * @returns Whether the request can continue. The Passport guard may return
   * a boolean, Promise, or Observable depending on its implementation.
   */
  canActivate(
    context: ExecutionContext,
  ): ReturnType<CanActivate['canActivate']> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    return super.canActivate(context);
  }
}
