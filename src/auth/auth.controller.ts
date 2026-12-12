import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
} from '@nestjs/common';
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
import { LinkGoogleAccountDto } from './dto/link-google-account.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { SetPasswordDto } from './dto/set-password.dto';

/**
 * Authentication Controller.
 *
 * Provides endpoints for:
 * - Password-based registration
 * - Password-based login
 * - Google authentication
 * - Google account linking
 * - Mobile OTP authentication
 * - Retrieving the current authenticated user
 *
 * Authentication routes are protected globally by JwtAuthGuard unless
 * explicitly marked with the `@Public()` decorator.
 *
 * The authentication architecture is stateless and uses JWT access tokens.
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
   * At least one identifier is required.
   *
   * A successful registration returns a JWT access token.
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
    status: HttpStatus.CREATED,
    description: 'User registered successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid registration data.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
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
  @HttpCode(HttpStatus.OK)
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
    status: HttpStatus.OK,
    description: 'User authenticated successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid login credentials format.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Invalid credentials or inactive user account.',
  })
  login(@Body() dto: LoginPasswordDto) {
    return this.authService.loginPassword(dto);
  }

  /**
   * Authenticates or registers a user using a Google credential.
   *
   * The submitted Google credential is verified by the authentication
   * provider before an application account is created or authenticated.
   *
   * @param dto Google authentication credential.
   * @returns Authentication result containing the authenticated user
   * and JWT access token.
   */
  @Post('google')
  @Public()
  @HttpCode(HttpStatus.OK)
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
    status: HttpStatus.OK,
    description: 'Google authentication completed successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid Google credential.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Google credential verification failed.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'An existing account conflicts with the Google identity and must use the existing authentication method.',
  })
  googleLogin(@Body() dto: GoogleLoginDto) {
    return this.authService.googleLogin(dto);
  }

  /**
   * Links a verified Google account to the currently authenticated user.
   *
   * The current user must already be authenticated with a valid JWT.
   * Google accounts are never linked automatically based only on email.
   *
   * @param userId Authenticated application user ID.
   * @param dto Google account linking credential.
   * @returns Result describing the successful account link.
   */
  @Post('google/link')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Link Google account',
    description:
      'Links a verified Google account to the currently authenticated user.',
  })
  @ApiBody({
    type: LinkGoogleAccountDto,
    description: 'Google credential used for account linking.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Google account linked successfully.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description:
      'The authentication token is invalid or the current user is inactive.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'The Google account is already linked to this or another user.',
  })
  linkGoogleAccount(
    @CurrentUser('sub') userId: number,
    @Body() dto: LinkGoogleAccountDto,
  ) {
    return this.authService.linkGoogleAccount(userId, dto.credential);
  }

  /**
   * Requests a one-time password for mobile authentication.
   *
   * The authentication purpose is determined automatically by the backend:
   *
   * - Existing mobile number → LOGIN
   * - Unknown mobile number → REGISTER
   *
   * The client does not provide or control the OTP purpose.
   *
   * @param dto Mobile OTP request data.
   * @returns OTP expiration timestamp.
   */
  @Post('otp/request')
  @Public()
  @ApiOperation({
    summary: 'Request OTP',
    description:
      'Generates a one-time password for mobile registration or login. The authentication purpose is determined automatically by the backend.',
  })
  @ApiBody({
    type: RequestOtpDto,
    description: 'Mobile number used for OTP authentication.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'OTP generated successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid OTP request.',
  })
  @ApiResponse({
    status: HttpStatus.TOO_MANY_REQUESTS,
    description:
      'OTP request rate limit exceeded. The client must wait before requesting another OTP.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Existing user account is inactive.',
  })
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.authService.requestOtp(dto);
  }

  /**
   * Verifies a one-time password and authenticates the user.
   *
   * The OTP purpose is resolved from the persisted OTP request and is never
   * supplied by the client.
   *
   * A successful verification either:
   * - registers a new user when the OTP purpose is REGISTER, or
   * - authenticates an existing user when the OTP purpose is LOGIN.
   *
   * @param dto Mobile OTP verification data.
   * @returns Authentication result containing the authenticated user
   * and JWT access token.
   */
  @Post('otp/verify')
  @Public()
  @ApiOperation({
    summary: 'Verify OTP',
    description:
      'Verifies a mobile OTP and authenticates or registers the user according to the purpose stored with the OTP request.',
  })
  @ApiBody({
    type: VerifyOtpDto,
    description: 'Mobile number and six-digit OTP code.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'OTP verified successfully and authentication completed.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid or expired OTP.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description:
      'OTP verification failed, the user is inactive, or maximum attempts were exceeded.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'The OTP registration conflicts with an account created concurrently.',
  })
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto);
  }

  /**
   * Returns the authentication methods currently available to clients.
   *
   * This endpoint is public because unauthenticated clients need to know
   * which authentication options are currently available before starting
   * an authentication flow.
   *
   * @returns Current authentication method availability.
   */
  @Get('methods')
  @Public()
  @ApiOperation({
    summary: 'Get authentication methods',
    description:
      'Returns the authentication methods currently enabled for login and registration.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'Current authentication method availability returned successfully.',
  })
  getAuthenticationMethods() {
    return this.authService.getAuthenticationMethods();
  }

  /**
   * Returns the currently authenticated user.
   *
   * The JWT access token is validated by the global JwtAuthGuard before
   * this handler executes. The `sub` claim identifies the user whose
   * current database state is returned by AuthService.
   *
   * @param userId Authenticated user ID extracted from the JWT `sub` claim.
   * @returns The current authenticated user.
   */
  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get current user',
    description:
      'Returns the current authenticated user associated with the supplied JWT access token.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Authenticated user returned successfully.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Missing, invalid, expired, or inactive authentication.',
  })
  me(@CurrentUser('sub') userId: number) {
    return this.authService.me(userId);
  }

  /**
   * Changes the password of the currently authenticated user.
   *
   * The current password is verified by AuthService before the new
   * password is persisted.
   *
   * @param userId - Authenticated user ID.
   * @param dto - Current and new password values.
   * @returns Password change confirmation.
   */
  @Patch('password/change')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Change account password',
    description:
      'Changes the authenticated user password after verifying the current password.',
  })
  @ApiBody({
    type: ChangePasswordDto,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Password changed successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Current password is incorrect, or password change is not available for this account.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication token is missing, invalid, or expired.',
  })
  changePassword(
    @CurrentUser('sub') userId: number,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(userId, dto);
  }

  /**
   * Returns whether the authenticated user has a password configured.
   *
   * @param userId - Authenticated user ID.
   * @returns Password configuration status.
   */
  @Get('password/status')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get password configuration status',
    description:
      'Returns whether the authenticated account has password authentication enabled.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Password configuration status returned successfully.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication token is missing, invalid, or expired.',
  })
  getPasswordStatus(@CurrentUser('sub') userId: number) {
    return this.authService.getPasswordStatus(userId);
  }

  /**
   * Sets the first password for the authenticated user.
   *
   * This endpoint is intended for accounts that were initially created
   * through OTP or Google authentication.
   *
   * @param userId - Authenticated user ID.
   * @param dto - New password data.
   * @returns Password configuration confirmation.
   */
  @Post('password/set')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Set account password',
    description:
      'Enables password authentication for an account that does not already have a password.',
  })
  @ApiBody({
    type: SetPasswordDto,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Password configured successfully.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'The account already has a password.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Authentication token is missing, invalid, or expired.',
  })
  setPassword(@CurrentUser('sub') userId: number, @Body() dto: SetPasswordDto) {
    return this.authService.setPassword(userId, dto);
  }
}
