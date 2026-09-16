import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Reads the authenticated user, or one of its properties, from the request.
 */
export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();

    const user = request.user;

    if (!data) {
      return user;
    }

    return user?.[data];
  },
);
