import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthAccount } from '../auth/entities/auth-account.entity';
import { UserPermission } from '../permissions/entities/user-permission.entity';
import { Order } from '../orders/entities/order.entity';

import { Address } from './entities/address.entity';
import { User } from './entities/user.entity';

import { AdminCustomersController } from './admin-customers.controller';
import { AdminCustomersService } from './admin-customers.service';
import { AddressesController } from './addresses.controller';
import { AddressesService } from './addresses.service';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

/**
 * Configures the user management module.
 *
 * This module provides administrative customer management,
 * STAFF account management, user profile management,
 * and saved delivery address management.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Address,
      Order,
      AuthAccount,
      UserPermission,
    ]),
  ],
  controllers: [
    UsersController,
    AdminCustomersController,
    ProfileController,
    AddressesController,
  ],
  providers: [
    UsersService,
    AdminCustomersService,
    ProfileService,
    AddressesService,
  ],
  exports: [UsersService],
})
export class UsersModule {}
