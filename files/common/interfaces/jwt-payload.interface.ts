import { UserRole } from '../../users/enums/user-role.enum';

export interface JwtPayload {
  sub: number;
  role: UserRole;
  type: 'access';
}
