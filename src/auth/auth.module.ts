import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';

import { JwtStrategy } from './strategies/jwt.strategy';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { GoogleAuthProvider } from './providers/google-auth.provider';
import { OtpService } from './otp.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities';
import { AuthAccount } from './entities/auth-account.entity';
import { OtpRequest } from './entities';

type JwtExpiresIn = `${number}${'s' | 'm' | 'h' | 'd' | 'w' | 'y'}`;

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
    TypeOrmModule.forFeature([User, AuthAccount, OtpRequest]),
  ],

  providers: [JwtStrategy, AuthService, GoogleAuthProvider, OtpService],

  exports: [PassportModule, JwtModule],

  controllers: [AuthController],
})
/**
 * Provides password, OTP, Google, and JWT authentication infrastructure.
 *
 * JWT signing options are resolved from the application configuration and
 * authentication persistence is scoped to the user and account entities.
 */
export class AuthModule {}
