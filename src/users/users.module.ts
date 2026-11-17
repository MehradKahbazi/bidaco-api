import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { User } from './entities/user.entity';
import { AuthAccount } from '../auth/entities/auth-account.entity';
import { UserPermission } from '../permissions/entities/user-permission.entity';

import { UsersController } from './users.controller';
import { UsersService } from './users.service';

/**
 * Configures the user management module.
 *
 * @remarks
 * This module provides the functionality required to manage user accounts,
 * including retrieving users, creating STAFF accounts, and updating
 * user roles and account statuses.
 *
 * It registers the repositories required by UsersService through
 * TypeORM and exposes the user management controller.
 *
 * @see UsersController
 * @see UsersService
 * @see User
 * @see AuthAccount
 * @see UserPermission
 */
@Module({
  /**
   * Registers the TypeORM repositories required by this module.
   *
   * User is used for user account operations.
   * AuthAccount is used when creating password-based STAFF accounts.
   * UserPermission is used when managing permissions associated with users.
   */
  imports: [TypeOrmModule.forFeature([User, AuthAccount, UserPermission])],

  /**
   * Registers the HTTP controller responsible for user management endpoints.
   */
  controllers: [UsersController],

  /**
   * Registers the service responsible for user management business logic.
   */
  providers: [UsersService],

  /**
   * Makes UsersService available to other modules that import UsersModule.
   */
  exports: [UsersService],
})
export class UsersModule {}
