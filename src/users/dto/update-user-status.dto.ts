import { IsEnum } from 'class-validator';

import { UserStatus } from '../enums/user-status.enum';

/**
 * Defines the payload used to update a user's account status.
 *
 * @remarks
 * Only values defined in {@link UserStatus} are accepted.
 * The corresponding endpoint must be restricted to ADMIN users.
 *
 * Blocking a user prevents them from accessing protected
 * endpoints when the current user status is checked by
 * the CurrentUserGuard.
 *
 * @see UserStatus
 */
export class UpdateUserStatusDto {
  /**
   * The new account status assigned to the user.
   *
   * @remarks
   * Must be a valid member of the UserStatus enum.
   *
   * @example BLOCKED
   */
  @IsEnum(UserStatus)
  status: UserStatus;
}
