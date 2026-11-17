import { CustomDecorator, SetMetadata } from '@nestjs/common';

import { PermissionCode } from '../../permissions/permission-catalog';

export const PERMISSIONS_KEY = 'permissions';

/**
 * Requires the user to have every specified permission.
 */
export const Permissions = (
  ...permissions: PermissionCode[]
): CustomDecorator<typeof PERMISSIONS_KEY> =>
  SetMetadata(PERMISSIONS_KEY, permissions);
