import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthAccount } from '../auth/entities/auth-account.entity';
import { UserPermission } from '../permissions/entities/user-permission.entity';

import { Address } from './entities/address.entity';
import { User } from './entities/user.entity';

import { AddressesController } from './addresses.controller';
import { AddressesService } from './addresses.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

/**
 * Configures the user management module.
 *
 * @remarks
 * This module provides functionality for:
 * - Administrative user management.
 * - Creating STAFF accounts.
 * - Updating user roles and account statuses.
 * - Managing saved delivery addresses for authenticated users.
 *
 * It registers the repositories required by its services through TypeORM
 * and exposes the relevant HTTP controllers.
 *
 * @see UsersController
 * @see UsersService
 * @see AddressesController
 * @see AddressesService
 * @see User
 * @see Address
 * @see AuthAccount
 * @see UserPermission
 */
@Module({
  /**
   * Registers the TypeORM repositories required by this module.
   *
   * User is used for user account operations and address ownership.
   * Address is used for saved delivery address management.
   * AuthAccount is used when creating password-based STAFF accounts.
   * UserPermission is used when managing permissions associated with users.
   */
  imports: [
    TypeOrmModule.forFeature([User, Address, AuthAccount, UserPermission]),
  ],

  /**
   * Registers the HTTP controllers.
   *
   * UsersController handles ADMIN-only user management operations.
   * AddressesController handles authenticated users' own addresses.
   */
  controllers: [UsersController, AddressesController],

  /**
   * Registers the services responsible for business logic.
   */
  providers: [UsersService, AddressesService],

  /**
   * Makes UsersService available to other modules that import UsersModule.
   */
  exports: [UsersService],
})
export class UsersModule {}
