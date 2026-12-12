import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { User } from './entities/user.entity';
import { UpdateOwnProfileDto } from './dto/update-own-profile.dto';

/**
 * Provides customer self-profile operations.
 *
 * @remarks
 * Authenticated users can update only their own permitted profile fields.
 * Contact information and administrative properties cannot be modified
 * through this service.
 *
 * @see User
 * @see UpdateOwnProfileDto
 */
@Injectable()
export class ProfileService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  /**
   * Updates the profile of the authenticated user.
   *
   * @param userId - ID of the authenticated user.
   * @param dto - Editable profile fields.
   * @returns Updated user profile.
   * @throws NotFoundException If the user does not exist.
   */
  async updateOwnProfile(
    userId: number,
    dto: UpdateOwnProfileDto,
  ): Promise<ReturnType<ProfileService['serializeUser']>> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('کاربر موردنظر پیدا نشد');
    }

    if (dto.firstName !== undefined) {
      user.firstName = dto.firstName;
    }

    if (dto.lastName !== undefined) {
      user.lastName = dto.lastName;
    }

    const updatedUser = await this.userRepository.save(user);

    return this.serializeUser(updatedUser);
  }

  /**
   * Converts a User entity into a safe profile response.
   *
   * @remarks
   * Sensitive authentication data and entity relations are not exposed.
   *
   * @param user - User entity.
   * @returns Serialized user profile.
   */
  private serializeUser(user: User) {
    return {
      id: user.id,
      mobile: user.mobile,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
