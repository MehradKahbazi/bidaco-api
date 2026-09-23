import { SetMetadata, CustomDecorator } from '@nestjs/common';

/**
 * Metadata key used to identify routes that do not require JWT
 * authentication.
 */
export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marks a controller or route as publicly accessible.
 *
 * Routes decorated with `@Public()` bypass the global
 * `JwtAuthGuard`.
 *
 * This decorator does not disable other global guards unless those
 * guards explicitly respect the same metadata.
 *
 * @returns NestJS custom decorator containing public-route metadata.
 *
 * @example
 * ```ts
 * @Public()
 * @Post('login')
 * login() {
 *   // ...
 * }
 * ```
 */
export const Public = (): CustomDecorator<typeof IS_PUBLIC_KEY> =>
  SetMetadata(IS_PUBLIC_KEY, true);
