import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';

import { User } from './entities/user.entity';
import { UpdateOwnProfileDto } from './dto/update-own-profile.dto';

/**
 * Provides customer self-profile operations.
 *
 * @remarks
 * This service allows an authenticated user to update only their own
 * permitted profile fields. Administrative properties such as role and
 * account status cannot be modified through this service.
 *
 * Unique mobile and email constraints are enforced by the database.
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
   * @param dto - Profile fields to update.
   * @returns Updated user profile.
   *
   * @throws NotFoundException If the user does not exist.
   * @throws ConflictException If mobile or email is already used by another user.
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

    if (dto.mobile !== undefined) {
      user.mobile = dto.mobile;
    }

    if (dto.email !== undefined) {
      user.email = dto.email;
    }

    try {
      const updatedUser = await this.userRepository.save(user);

      return this.serializeUser(updatedUser);
    } catch (error) {
      if (this.isUniqueConstraintViolation(error)) {
        throw new ConflictException(
          'این شماره موبایل یا ایمیل قبلاً توسط کاربر دیگری ثبت شده است',
        );
      }

      throw error;
    }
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

  /**
   * Checks whether a database error represents a unique constraint violation.
   *
   * @param error - Error thrown by TypeORM or the database driver.
   * @returns Whether the error is a MySQL duplicate-entry error.
   */
  private isUniqueConstraintViolation(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }

    const driverError = error.driverError as {
      code?: string;
      errno?: number;
    };

    return driverError.code === 'ER_DUP_ENTRY' || driverError.errno === 1062;
  }
}
