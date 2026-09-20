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

/**
 * Composes the application-wide configuration, persistence, security,
 * authentication, health, and global authorization providers.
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
    DatabaseModule,
    SecurityModule,
    AuthModule,
    HealthModule,
    // Business modules will be added here.
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },

    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
/**
 * Composes the application-wide configuration, persistence, security,
 * authentication, health, and global authorization providers.
 */
export class AppModule {}
