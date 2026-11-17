import { UserRole } from '../../users/enums/user-role.enum';
import { UserStatus } from '../../users/enums/user-status.enum';

export interface AuthenticatedUser {
  id: number;
  role: UserRole;
  status: UserStatus;
}

export interface AuthenticatedRequest {
  user?: {
    sub: number;
    role: UserRole;
    type: 'access';
  };
  authUser?: AuthenticatedUser;
}
