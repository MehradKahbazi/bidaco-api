import { UserRole } from '../../users/enums/user-role.enum';

/**
 * Claims issued for an authenticated access token.
 *
 * The payload intentionally contains only the information required by
 * authentication and authorization. Sensitive user data must not be stored
 * inside the JWT.
 *
 * @interface JwtPayload
 */
export interface JwtPayload {
  /**
   * Unique application user identifier.
   */
  sub: number;

  /**
   * User role used by authorization guards.
   *
   * This value represents the role at the time the token was issued.
   */
  role: UserRole;

  /**
   * Identifies this JWT as an access token.
   */
  type: 'access';
}
