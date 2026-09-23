import { CustomDecorator, SetMetadata } from '@nestjs/common';

import { UserRole } from '../../users/enums/user-role.enum';

/**
 * Metadata key used by the roles authorization guard.
 */
export const ROLES_KEY = 'roles';

/**
 * Restricts access to users having at least one of the specified roles.
 *
 * @param roles Roles allowed to access the decorated route or controller.
 * @returns NestJS custom decorator containing the required roles metadata.
 *
 * @example
 * ```ts
 * @Roles(UserRole.ADMIN)
 * @Get()
 * findAll() {
 *   // ...
 * }
 * ```
 */
export const Roles = (
  ...roles: UserRole[]
): CustomDecorator<typeof ROLES_KEY> => SetMetadata(ROLES_KEY, roles);
