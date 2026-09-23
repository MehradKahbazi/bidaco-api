import { createParamDecorator, ExecutionContext } from '@nestjs/common';

import { JwtPayload } from '../../auth/interfaces/jwt-payload.interface';

/**
 * Represents the authenticated HTTP request used by the
 * `CurrentUser` decorator.
 */
interface AuthenticatedRequest {
  /**
   * JWT payload populated by the authentication guard.
   */
  user?: JwtPayload;
}

/**
 * Reads the authenticated user payload, or one of its properties,
 * from the current HTTP request.
 *
 * When no property name is provided, the complete JWT payload is returned.
 *
 * @param data Optional JWT payload property name.
 * @param ctx Current NestJS execution context.
 * @returns The authenticated user payload or the requested property.
 *
 * @example
 * ```ts
 * @Get('me')
 * getCurrentUser(@CurrentUser() user: JwtPayload) {
 *   return user;
 * }
 * ```
 *
 * @example
 * ```ts
 * @Get('me')
 * getCurrentUserId(@CurrentUser('sub') userId: number) {
 *   return userId;
 * }
 * ```
 */
export const CurrentUser = createParamDecorator(
  (data: keyof JwtPayload | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();

    const user = request.user;

    if (!data) {
      return user;
    }

    return user?.[data];
  },
);
