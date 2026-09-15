import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';

import { JwtStrategy } from './strategies/jwt.strategy';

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
  ],

  providers: [JwtStrategy],

  exports: [PassportModule, JwtModule],
})
export class AuthModule {}
