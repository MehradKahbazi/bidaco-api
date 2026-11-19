import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import configuration from './config/configuration';
import { envValidationSchema } from './config/env.validators';
import { databaseConfig } from './config/database.config';

import { DatabaseModule } from './common/database/database.module';
import { SecurityModule } from './common/security/security.module';

import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { CurrentUserGuard } from './common/guards/current-user.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';

import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { PermissionsModule } from './permissions/permissions.module';
import { UsersModule } from './users/users.module';
import { CategoriesModule } from './categories/categories.module';
import { ProductsModule } from './products/products.module';
import { InventoryModule } from './inventory/inventory.module';

import { User } from './users/entities';

/**
 * Root application module.
 *
 * Responsible for composing the application's global configuration,
 * database connection, security infrastructure, authentication,
 * authorization, and business-domain modules.
 *
 * The module also registers the global HTTP guards used to enforce
 * authentication and authorization across the application.
 *
 * Global guards are registered through APP_GUARD so that their behavior
 * applies to controllers and routes throughout the application unless
 * explicitly overridden by route-level metadata.
 *
 * Application responsibilities are organized into feature modules:
 *
 * - AuthModule: Authentication and identity-related operations.
 * - HealthModule: Application health and availability endpoints.
 * - PermissionsModule: Permission catalog and user permission management.
 * - UsersModule: User management.
 * - CategoriesModule: Category management and public category endpoints.
 * - ProductsModule: Product management and public product endpoints.
 * - InventoryModule: Inventory persistence and warehouse administration.
 *
 * Configuration and database infrastructure are initialized centrally
 * to provide consistent application-wide dependencies.
 */
@Module({
  imports: [
    /**
     * Loads application configuration from environment variables
     * and the configuration factory.
     *
     * Configuration is global, cached for subsequent access, and supports
     * variable expansion. The validation schema is applied during startup
     * to reject invalid environment configuration.
     */
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      expandVariables: true,
      load: [configuration],
      validationSchema: envValidationSchema,
    }),

    /**
     * Initializes the application's primary TypeORM database connection.
     *
     * Connection options are provided by the centralized database
     * configuration factory.
     */
    TypeOrmModule.forRoot(databaseConfig()),

    /**
     * Registers the User repository for dependency injection within
     * the root module.
     */
    TypeOrmModule.forFeature([User]),

    /**
     * Shared infrastructure modules.
     */
    DatabaseModule,
    SecurityModule,

    /**
     * Authentication and application monitoring modules.
     */
    AuthModule,
    HealthModule,

    /**
     * Authorization and user-management modules.
     */
    PermissionsModule,
    UsersModule,

    /**
     * Business-domain modules.
     */
    CategoriesModule,
    ProductsModule,
    InventoryModule,
  ],

  /**
   * Registers global guards in the order in which they are applied.
   *
   * JwtAuthGuard:
   * Authenticates incoming requests and establishes the authenticated user
   * context. Routes marked with the Public decorator can bypass authentication.
   *
   * CurrentUserGuard:
   * Resolves and validates the current authenticated user context required
   * by subsequent authorization guards.
   *
   * RolesGuard:
   * Enforces route-level role restrictions when roles are declared.
   *
   * PermissionsGuard:
   * Enforces route-level permission requirements using the application's
   * permission catalog and the authenticated user's assigned permissions.
   */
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
