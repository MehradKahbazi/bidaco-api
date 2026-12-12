import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthAccount } from '../auth/entities/auth-account.entity';
import { UserPermission } from '../permissions/entities/user-permission.entity';

import { Address } from './entities/address.entity';
import { User } from './entities/user.entity';

import { AddressesController } from './addresses.controller';
import { AddressesService } from './addresses.service';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';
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
 * - Managing authenticated users' own profiles.
 * - Managing saved delivery addresses.
 *
 * @see UsersController
 * @see UsersService
 * @see ProfileController
 * @see ProfileService
 * @see AddressesController
 * @see AddressesService
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([User, Address, AuthAccount, UserPermission]),
  ],
  controllers: [UsersController, ProfileController, AddressesController],
  providers: [UsersService, ProfileService, AddressesService],
  exports: [UsersService],
})
export class UsersModule {}
