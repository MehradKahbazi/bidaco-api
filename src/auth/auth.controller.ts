import { Body, Controller, Get, Post } from '@nestjs/common';

import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

import { AuthService } from './auth.service';

import { RegisterPasswordDto } from './dto/register-password.dto';
import { LoginPasswordDto } from './dto/login-password.dto';
import { GoogleLoginDto } from './dto/google-login.dto';

@Controller('auth')
/**
 * Exposes the authentication entry points while leaving authentication
 * decisions to {@link AuthService}.
 */
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  /**
   * Registers a password-based account using a mobile number or email.
   */
  register(
    @Body()
    dto: RegisterPasswordDto,
  ) {
    return this.authService.registerPassword(dto);
  }

  @Public()
  @Post('login')
  /**
   * Authenticates a user with password credentials.
   */
  login(
    @Body()
    dto: LoginPasswordDto,
  ) {
    return this.authService.loginPassword(dto);
  }

  @Public()
  @Post('google')
  /**
   * Authenticates or registers a user from a verified Google credential.
   */
  googleLogin(
    @Body()
    dto: GoogleLoginDto,
  ) {
    return this.authService.googleLogin(dto);
  }

  @Get('me')
  /**
   * Returns the authenticated request user supplied by the JWT strategy.
   */
  me(
    @CurrentUser()
    user: unknown,
  ) {
    return user;
  }
}
