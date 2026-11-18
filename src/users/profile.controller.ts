import { Body, Controller, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';

import { ProfileService } from './profile.service';
import { UpdateOwnProfileDto } from './dto/update-own-profile.dto';

/**
 * Provides endpoints for authenticated users to manage their own profiles.
 *
 * @remarks
 * This controller is intentionally separate from UsersController.
 * It does not apply the ADMIN role restriction used by administrative
 * user-management endpoints.
 *
 * Authentication is still required through the application's
 * authentication guards and CurrentUser decorator.
 *
 * @see ProfileService
 */
@ApiTags('User Profile')
@ApiBearerAuth()
@Controller('users')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  /**
   * Updates the authenticated user's profile.
   *
   * @remarks
   * The user ID is extracted from the authenticated request.
   * Clients cannot specify or override the target user ID.
   *
   * @param userId - ID of the authenticated user.
   * @param dto - Profile fields to update.
   *
   * @returns Updated user profile.
   *
   * @example
   * PATCH /users/me
   *
   * {
   *   "firstName": "Mehrad",
   *   "lastName": "Kahbazi",
   *   "email": "mehrad@example.com"
   * }
   */
  @Patch('me')
  @ApiOperation({
    summary: 'Update the authenticated user profile',
    description:
      'Updates the first name, last name, and email of the authenticated user.',
  })
  updateOwnProfile(
    @CurrentUser('sub') userId: number,
    @Body() dto: UpdateOwnProfileDto,
  ) {
    return this.profileService.updateOwnProfile(userId, dto);
  }
}
