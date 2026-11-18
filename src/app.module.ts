import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import configuration from './config/configuration';
import { envValidationSchema } from './config/env.validators';
import { databaseConfig } from './config/database.config';
import { DatabaseModule } from './common/database/database.module';
import { SecurityModule } from './common/security/security.module';
import { AuthModule } from './auth/auth.module';
import { APP_GUARD } from '@nestjs/core';

import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { HealthModule } from './health/health.module';
import { PermissionsModule } from './permissions/permissions.module';
import { CurrentUserGuard } from './common/guards/current-user.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { UsersModule } from './users/users.module';
import { User } from './users/entities';
import { CategoriesModule } from './categories/categories.module';
import { ProductsModule } from './products/products.module';

/**
 * Composes the application-wide configuration, persistence, security,
 * authentication, health, authorization, and business modules.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      expandVariables: true,
      load: [configuration],
      validationSchema: envValidationSchema,
    }),

    TypeOrmModule.forRoot(databaseConfig()),
    TypeOrmModule.forFeature([User]),
    DatabaseModule,
    SecurityModule,
    AuthModule,
    HealthModule,
    PermissionsModule,
    UsersModule,
    CategoriesModule,
    ProductsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: CurrentUserGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
  ],
})
export class AppModule {}
