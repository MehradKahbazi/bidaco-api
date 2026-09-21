import { Body, Controller, Get, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';

import { AuthService } from './auth.service';
import { GoogleLoginDto } from './dto/google-login.dto';
import { LoginPasswordDto } from './dto/login-password.dto';
import { RegisterPasswordDto } from './dto/register-password.dto';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';

/**
 * Authentication Controller.
 *
 * Provides endpoints for:
 * - Password-based registration
 * - Password-based login
 * - Google authentication
 * - Mobile OTP authentication
 * - Retrieving the current authenticated user
 *
 * All authentication endpoints except `GET /auth/me` are publicly accessible.
 *
 * @class AuthController
 */
@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  /**
   * Creates an instance of AuthController.
   *
   * @param authService Service responsible for authentication operations.
   */
  constructor(private readonly authService: AuthService) {}

  /**
   * Registers a new user using password authentication.
   *
   * The user can register using either a mobile number or an email address.
   * The authentication service creates the user account and returns
   * the authentication result.
   *
   * @param dto Password registration data.
   * @returns Authentication result containing the newly registered user
   * and access token.
   */
  @Post('register')
  @Public()
  @ApiOperation({
    summary: 'Register with password',
    description:
      'Creates a new user account using a mobile number or email address and returns a JWT access token.',
  })
  @ApiBody({
    type: RegisterPasswordDto,
    description: 'Password registration credentials.',
  })
  @ApiResponse({
    status: 201,
    description: 'User registered successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid registration data.',
  })
  @ApiResponse({
    status: 409,
    description:
      'A user with the supplied mobile number or email already exists.',
  })
  register(@Body() dto: RegisterPasswordDto) {
    return this.authService.registerPassword(dto);
  }

  /**
   * Authenticates a user using password credentials.
   *
   * The user must provide exactly one supported identifier:
   * mobile number or email address.
   *
   * @param dto Password authentication credentials.
   * @returns Authentication result containing the authenticated user
   * and JWT access token.
   */
  @Post('login')
  @Public()
  @ApiOperation({
    summary: 'Login with password',
    description:
      'Authenticates a user using a mobile number or email address and password.',
  })
  @ApiBody({
    type: LoginPasswordDto,
    description: 'Password authentication credentials.',
  })
  @ApiResponse({
    status: 201,
    description: 'User authenticated successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid login credentials format.',
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid credentials or blocked user account.',
  })
  login(@Body() dto: LoginPasswordDto) {
    return this.authService.loginPassword(dto);
  }

  /**
   * Authenticates or registers a user using a Google credential.
   *
   * The submitted Google credential is verified by the authentication service.
   *
   * @param dto Google authentication credential.
   * @returns Authentication result containing the authenticated user
   * and JWT access token.
   */
  @Post('google')
  @Public()
  @ApiOperation({
    summary: 'Login with Google',
    description:
      'Verifies a Google credential and authenticates or registers the corresponding user.',
  })
  @ApiBody({
    type: GoogleLoginDto,
    description: 'Google authentication credential.',
  })
  @ApiResponse({
    status: 201,
    description: 'Google authentication completed successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid Google credential.',
  })
  @ApiResponse({
    status: 401,
    description: 'Google credential verification failed.',
  })
  googleLogin(@Body() dto: GoogleLoginDto) {
    return this.authService.googleLogin(dto);
  }

  /**
   * Requests a one-time password for mobile authentication.
   *
   * Depending on the requested purpose, the OTP can be used for:
   * - New user registration
   * - Existing user login
   *
   * @param dto OTP request data.
   * @returns Result of the OTP generation and delivery operation.
   */
  @Post('otp/request')
  @Public()
  @ApiOperation({
    summary: 'Request OTP',
    description:
      'Generates a one-time password for mobile registration or login.',
  })
  @ApiBody({
    type: RequestOtpDto,
    description: 'Mobile number and OTP purpose.',
  })
  @ApiResponse({
    status: 201,
    description: 'OTP generated successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid OTP request.',
  })
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.authService.requestOtp(dto);
  }

  /**
   * Verifies a one-time password and authenticates the user.
   *
   * A valid OTP must:
   * - Match the requested mobile number.
   * - Match the requested purpose.
   * - Not be expired.
   * - Not have been used previously.
   * - Not have exceeded the maximum verification attempts.
   *
   * A successful verification results in a JWT access token.
   *
   * @param dto OTP verification data.
   * @returns Authentication result containing the authenticated user
   * and JWT access token.
   */
  @Post('otp/verify')
  @Public()
  @ApiOperation({
    summary: 'Verify OTP',
    description:
      'Verifies a mobile OTP and authenticates or registers the user depending on the OTP purpose.',
  })
  @ApiBody({
    type: VerifyOtpDto,
    description: 'Mobile number, OTP code, and OTP purpose.',
  })
  @ApiResponse({
    status: 201,
    description: 'OTP verified successfully and authentication completed.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid or expired OTP.',
  })
  @ApiResponse({
    status: 401,
    description: 'OTP verification failed or maximum attempts exceeded.',
  })
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto);
  }

  /**
   * Returns the currently authenticated user.
   *
   * Requires a valid JWT access token.
   *
   * @param user Authenticated user injected by the CurrentUser decorator.
   * @returns The authenticated user payload.
   */
  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get current user',
    description:
      'Returns the authenticated user associated with the supplied JWT access token.',
  })
  @ApiResponse({
    status: 200,
    description: 'Authenticated user returned successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Missing, invalid, or expired access token.',
  })
  me(@CurrentUser() user: unknown) {
    return user;
  }
}
