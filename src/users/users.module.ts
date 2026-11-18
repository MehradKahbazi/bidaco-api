import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { User } from './entities/user.entity';
import { AuthAccount } from '../auth/entities/auth-account.entity';
import { UserPermission } from '../permissions/entities/user-permission.entity';

import { UsersController } from './users.controller';
import { ProfileController } from './profile.controller';

import { UsersService } from './users.service';
import { ProfileService } from './profile.service';

/**
 * Configures the user management module.
 *
 * @remarks
 * This module provides functionality for administrative user management
 * and authenticated users managing their own profiles.
 *
 * Administrative operations remain in UsersController and UsersService.
 * Self-service profile updates are handled independently by
 * ProfileController and ProfileService.
 *
 * @see UsersController
 * @see ProfileController
 * @see UsersService
 * @see ProfileService
 * @see User
 */
@Module({
  /**
   * Registers the TypeORM repositories required by user-related services.
   */
  imports: [TypeOrmModule.forFeature([User, AuthAccount, UserPermission])],

  /**
   * Registers administrative and self-service profile controllers.
   */
  controllers: [UsersController, ProfileController],

  /**
   * Registers user-management and profile business services.
   */
  providers: [UsersService, ProfileService],

  /**
   * Exposes UsersService to other modules importing UsersModule.
   */
  exports: [UsersService],
})
export class UsersModule {}
