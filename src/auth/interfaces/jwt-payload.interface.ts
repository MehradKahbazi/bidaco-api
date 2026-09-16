import { UserRole } from '../../users/enums/user-role.enum';

/**
 * Claims issued for an authenticated access token.
 */
export interface JwtPayload {
  sub: number;
  role: UserRole;
  type: 'access';
}
