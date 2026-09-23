import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';

import { User } from '../users/entities/user.entity';
import { AuthAccount } from './entities/auth-account.entity';
import { AuthPolicy } from './entities/auth-policy.entity';
import { OtpRequest } from './entities/otp-request.entity';

import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GoogleAuthProvider } from './providers/google-auth.provider';
import { OtpService } from './otp.service';
import { AuthPolicyService } from './services/auth-policy.service';
import { JwtStrategy } from './strategies/jwt.strategy';

type JwtExpiresIn = `${number}${'s' | 'm' | 'h' | 'd' | 'w' | 'y'}`;

/**
 * Provides password, OTP, Google, and JWT authentication infrastructure.
 *
 * Authentication policies are persisted in the database and exposed through
 * `AuthPolicyService` so authentication methods can be enabled or disabled
 * independently for login and registration.
 *
 * @class AuthModule
 */
@Module({
  imports: [
    ConfigModule,

    PassportModule.register({
      defaultStrategy: 'jwt',
    }),

    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService): JwtModuleOptions => {
        const expiresIn =
          configService.get<string>('jwt.accessExpiresIn') ?? '15m';

        return {
          secret: configService.getOrThrow<string>('jwt.accessSecret'),
          signOptions: {
            expiresIn: expiresIn as JwtExpiresIn,
          },
        };
      },
    }),

    TypeOrmModule.forFeature([User, AuthAccount, OtpRequest, AuthPolicy]),
  ],

  providers: [
    JwtStrategy,
    AuthService,
    GoogleAuthProvider,
    OtpService,
    AuthPolicyService,
  ],

  exports: [PassportModule, JwtModule, AuthPolicyService],

  controllers: [AuthController],
})
export class AuthModule {}
