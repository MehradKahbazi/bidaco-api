import { Body, Controller, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';

import { ProfileService } from './profile.service';
import { UpdateOwnProfileDto } from './dto/update-own-profile.dto';

/**
 * Provides endpoints for authenticated users to manage their own profiles.
 *
 * @remarks
 * This controller is separate from administrative user-management endpoints.
 * It allows users to update only their own permitted profile fields.
 *
 * @see ProfileService
 */
@ApiTags('User Profile')
@ApiBearerAuth()
@Controller('users')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  /**
   * Updates the authenticated user's editable profile information.
   *
   * @param userId - ID of the authenticated user.
   * @param dto - Editable profile fields.
   * @returns Updated user profile.
   *
   * @example
   * PATCH /users/me
   *
   * {
   *   "firstName": "Mehrad",
   *   "lastName": "Kahbazi"
   * }
   */
  @Patch('me')
  @ApiOperation({
    summary: 'Update the authenticated user profile',
    description:
      'Updates the first and last name. Mobile and email changes require a separate verification process.',
  })
  updateOwnProfile(
    @CurrentUser('sub') userId: number,
    @Body() dto: UpdateOwnProfileDto,
  ) {
    return this.profileService.updateOwnProfile(userId, dto);
  }
}
