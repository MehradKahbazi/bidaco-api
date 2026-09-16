import { Body, Controller, Get, Post } from '@nestjs/common';

import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

import { AuthService } from './auth.service';

import { RegisterPasswordDto } from './dto/register-password.dto';
import { LoginPasswordDto } from './dto/login-password.dto';
import { GoogleLoginDto } from './dto/google-login.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  register(
    @Body()
    dto: RegisterPasswordDto,
  ) {
    return this.authService.registerPassword(dto);
  }

  @Public()
  @Post('login')
  login(
    @Body()
    dto: LoginPasswordDto,
  ) {
    return this.authService.loginPassword(dto);
  }

  @Public()
  @Post('google')
  googleLogin(
    @Body()
    dto: GoogleLoginDto,
  ) {
    return this.authService.googleLogin(dto);
  }

  @Get('me')
  me(
    @CurrentUser()
    user: unknown,
  ) {
    return user;
  }
}
