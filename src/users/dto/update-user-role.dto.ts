import { IsEnum } from 'class-validator';

import { UserRole } from '../enums/user-role.enum';

/**
 * Defines the payload used to update a user's role.
 *
 * @remarks
 * Only values defined in {@link UserRole} are accepted.
 * The corresponding endpoint must be restricted to ADMIN users.
 *
 * Changing a user's role may also affect their assigned permissions.
 * The backend handles permission cleanup when the target role
 * is changed to a role other than STAFF.
 *
 * @see UserRole
 */
export class UpdateUserRoleDto {
  /**
   * The new role assigned to the user.
   *
   * @remarks
   * Must be a valid member of the UserRole enum.
   *
   * @example STAFF
   */
  @IsEnum(UserRole)
  role: UserRole;
}
