import { SetMetadata } from '@nestjs/common';

import { ROLES_KEY } from '../guards/roles.guard';

/**
 * Declares the roles required by a route for the global roles guard.
 */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
