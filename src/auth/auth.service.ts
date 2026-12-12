import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { QueryFailedError, Repository } from 'typeorm';

import { User } from '../users/entities/user.entity';
import { UserStatus } from '../users/enums/user-status.enum';

import { AuthAccount, AuthProvider } from './entities/auth-account.entity';

import { OtpPurpose } from './enums/otp-purpose.enum';
import { AuthMethod } from './enums/auth-method.enum';

import { RegisterPasswordDto } from './dto/register-password.dto';
import { LoginPasswordDto } from './dto/login-password.dto';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { GoogleLoginDto } from './dto/google-login.dto';

import { OtpService, OtpVerificationResult } from './otp.service';
import { GoogleAuthProvider } from './providers/google-auth.provider';

import { HashingService } from '../common/security/hashing.service';
import { TransactionService } from '../common/database/transaction.service';

import { JwtPayload } from './interfaces/jwt-payload.interface';
import { AuthPolicyService } from './services/auth-policy.service';
import { UserRole } from '../users/enums/user-role.enum';
import { UpdateAuthPolicyDto } from './dto/update-auth-policy.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { SetPasswordDto } from './dto/set-password.dto';

/**
 * Coordinates application authentication flows.
 *
 * Supported authentication methods include:
 *
 * - password authentication,
 * - mobile OTP authentication,
 * - Google authentication,
 * - authenticated Google account linking,
 * - JWT access-token issuance.
 *
 * Authentication method availability is delegated to `AuthPolicyService`,
 * allowing administrators to control which methods are available for
 * registration and login.
 *
 * JWT authentication remains stateless.
 *
 * @class AuthService
 */
@Injectable()
export class AuthService {
  /**
   * Creates the authentication service.
   *
   * @param userRepository Repository used to access users.
   * @param authAccountRepository Repository used to access provider accounts.
   * @param jwtService Service responsible for JWT creation.
   * @param hashingService Service responsible for password and OTP hashing.
   * @param otpService Service responsible for OTP generation and verification.
   * @param googleAuthProvider Service responsible for Google credential
   * verification.
   * @param transactionService Shared database transaction service.
   * @param authPolicyService Authentication-method policy service.
   */
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    @InjectRepository(AuthAccount)
    private readonly authAccountRepository: Repository<AuthAccount>,

    private readonly jwtService: JwtService,

    private readonly hashingService: HashingService,

    private readonly otpService: OtpService,

    private readonly googleAuthProvider: GoogleAuthProvider,

    private readonly transactionService: TransactionService,

    private readonly authPolicyService: AuthPolicyService,
  ) {}

  /**
   * Registers a new user using password authentication.
   *
   * At least one of mobile or email must be supplied.
   *
   * @param dto Password registration data.
   * @returns Authentication response containing the JWT and user.
   *
   * @throws BadRequestException When neither mobile nor email is supplied.
   * @throws ConflictException When the identifier is already registered.
   */
  async registerPassword(dto: RegisterPasswordDto) {
    await this.authPolicyService.assertRegistrationMethodEnabled(
      AuthMethod.PASSWORD,
    );

    const mobile = this.normalizeMobile(dto.mobile);

    const email = this.normalizeEmail(dto.email);

    if (!mobile && !email) {
      throw new BadRequestException(
        'حداقل یکی از شماره موبایل یا ایمیل الزامی است',
      );
    }

    const existingUser = await this.findUserByIdentifier(mobile, email);

    if (existingUser) {
      throw new ConflictException(
        'حسابی با این شماره موبایل یا ایمیل از قبل وجود دارد',
      );
    }

    const passwordHash = await this.hashingService.hash(dto.password);

    try {
      const user = await this.transactionService.run(async (manager) => {
        const userRepository = manager.getRepository(User);

        const accountRepository = manager.getRepository(AuthAccount);

        const newUser = userRepository.create({
          mobile: mobile || null,
          email,
          role: UserRole.CUSTOMER,
          firstName: dto.firstName?.trim() || null,
          lastName: dto.lastName?.trim() || null,
        });

        const savedUser = await userRepository.save(newUser);

        const account = accountRepository.create({
          userId: savedUser.id,
          provider: AuthProvider.PASSWORD,
          providerAccountId: null,
          passwordHash,
        });

        await accountRepository.save(account);

        return savedUser;
      });

      return this.buildAuthResponse(user);
    } catch (error: unknown) {
      if (this.isUniqueConstraintViolation(error)) {
        throw new ConflictException(
          'حسابی با این شماره موبایل یا ایمیل از قبل وجود دارد',
        );
      }

      throw error;
    }
  }

  /**
   * Authenticates a user using password credentials.
   *
   * Exactly one identifier must be supplied.
   *
   * @param dto Password login credentials.
   * @returns Authentication response containing the JWT and user.
   *
   * @throws BadRequestException When zero or multiple identifiers are supplied.
   * @throws UnauthorizedException When credentials are invalid.
   */
  async loginPassword(dto: LoginPasswordDto) {
    await this.authPolicyService.assertLoginMethodEnabled(AuthMethod.PASSWORD);

    const mobile = this.normalizeMobile(dto.mobile);

    const email = this.normalizeEmail(dto.email);

    const hasMobile = Boolean(mobile);

    const hasEmail = Boolean(email);

    if ((hasMobile && hasEmail) || (!hasMobile && !hasEmail)) {
      throw new BadRequestException(
        'دقیقاً یکی از شماره موبایل یا ایمیل را وارد کنید',
      );
    }

    const user = await this.findUserByIdentifier(mobile, email);

    if (!user) {
      throw new UnauthorizedException('اطلاعات ورود نادرست است');
    }

    this.assertUserActive(user);

    const account = await this.authAccountRepository.findOne({
      where: {
        userId: user.id,
        provider: AuthProvider.PASSWORD,
      },
    });

    if (!account || !account.passwordHash) {
      throw new UnauthorizedException('اطلاعات ورود نادرست است');
    }

    const valid = await this.hashingService.verify(
      account.passwordHash,
      dto.password,
    );

    if (!valid) {
      throw new UnauthorizedException('اطلاعات ورود نادرست است');
    }

    return this.buildAuthResponse(user);
  }

  /**
   * Requests a mobile OTP for either login or registration.
   *
   * The authentication purpose is determined from the existence of the user.
   * Login and registration are checked independently against the current
   * authentication policy.
   *
   * @param dto Mobile number used for the OTP flow.
   * @returns OTP request result.
   */
  async requestOtp(dto: RequestOtpDto) {
    const mobile = this.normalizeMobile(dto.mobile);

    const existingUser = await this.userRepository.findOne({
      where: {
        mobile,
      },
    });

    if (existingUser) {
      await this.authPolicyService.assertLoginMethodEnabled(AuthMethod.OTP);

      this.assertUserActive(existingUser);

      return this.otpService.requestOtp(mobile, OtpPurpose.LOGIN);
    }

    await this.authPolicyService.assertRegistrationMethodEnabled(
      AuthMethod.OTP,
    );

    return this.otpService.requestOtp(mobile, OtpPurpose.REGISTER);
  }

  /**
   * Verifies an OTP and completes the corresponding authentication flow.
   *
   * OTP verification failures are returned from the transaction so that
   * failed-attempt counters can be committed before HTTP exceptions
   * are thrown outside the transaction.
   *
   * @param dto OTP verification request.
   * @returns Authentication response containing JWT and user information.
   * @throws UnauthorizedException When the OTP is invalid.
   * @throws HttpException When the maximum OTP attempts are exceeded.
   */
  async verifyOtp(dto: VerifyOtpDto) {
    type AuthResponse = Awaited<ReturnType<typeof this.buildAuthResponse>>;

    type VerifyOtpTransactionResult =
      | {
          kind: 'authenticated';
          response: AuthResponse;
        }
      | {
          kind: 'verification-failed';
          reason: 'INVALID_CODE' | 'MAX_ATTEMPTS';
        };

    const mobile = this.normalizeMobile(dto.mobile);

    const result =
      await this.transactionService.run<VerifyOtpTransactionResult>(
        async (manager): Promise<VerifyOtpTransactionResult> => {
          const verification: OtpVerificationResult =
            await this.otpService.verifyOtp(manager, mobile, dto.code);

          if (!verification.verified) {
            return {
              kind: 'verification-failed',
              reason: verification.reason,
            };
          }

          const otp = verification.otp;

          if (otp.purpose === OtpPurpose.LOGIN) {
            await this.authPolicyService.assertLoginMethodEnabled(
              AuthMethod.OTP,
            );
          } else {
            await this.authPolicyService.assertRegistrationMethodEnabled(
              AuthMethod.OTP,
            );
          }

          const userRepository = manager.getRepository(User);

          if (otp.purpose === OtpPurpose.REGISTER) {
            const existingUser = await userRepository.findOne({
              where: { mobile },
              withDeleted: true,
            });

            if (existingUser) {
              throw new ConflictException(
                'حسابی با این شماره موبایل از قبل وجود دارد',
              );
            }

            const user = userRepository.create({
              mobile,
              email: null,
              firstName: null,
              lastName: null,
              role: UserRole.CUSTOMER,
            });

            try {
              const savedUser = await userRepository.save(user);

              return {
                kind: 'authenticated',
                response: await this.buildAuthResponse(savedUser),
              };
            } catch (error: unknown) {
              if (this.isUniqueConstraintViolation(error)) {
                throw new ConflictException(
                  'حسابی با این شماره موبایل از قبل وجود دارد',
                );
              }

              throw error;
            }
          }

          const user = await userRepository.findOne({
            where: { mobile },
          });

          if (!user) {
            throw new UnauthorizedException('اطلاعات احراز هویت نادرست است');
          }

          this.assertUserActive(user);

          return {
            kind: 'authenticated',
            response: await this.buildAuthResponse(user),
          };
        },
      );

    if (result.kind === 'verification-failed') {
      if (result.reason === 'MAX_ATTEMPTS') {
        throw new HttpException(
          'Too many OTP attempts',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw new UnauthorizedException('Invalid OTP');
    }

    return result.response;
  }

  /**
   * Authenticates a user using a verified Google identity.
   *
   * Existing Google accounts are authenticated directly.
   *
   * If the Google email already belongs to another application account,
   * automatic linking is deliberately rejected. The user must first
   * authenticate with the existing account and explicitly link Google
   * through the account-linking flow.
   *
   * @param dto Google authentication credential.
   * @returns Authentication response containing JWT and user.
   */
  async googleLogin(dto: GoogleLoginDto) {
    await this.authPolicyService.assertLoginMethodEnabled(AuthMethod.GOOGLE);

    const googleUser = await this.googleAuthProvider.verify(dto.credential);

    const existingAccount = await this.authAccountRepository.findOne({
      where: {
        provider: AuthProvider.GOOGLE,
        providerAccountId: googleUser.providerAccountId,
      },
      relations: {
        user: true,
      },
    });

    if (existingAccount?.user) {
      this.assertUserActive(existingAccount.user);

      return this.buildAuthResponse(existingAccount.user);
    }

    const existingEmailUser = await this.userRepository.findOne({
      where: {
        email: googleUser.email,
      },
    });

    if (existingEmailUser) {
      throw new ConflictException(
        'حسابی با این ایمیل وجود دارد. لطفاً با روش ورود قبلی وارد شوید و سپس حساب گوگل را متصل کنید',
      );
    }

    try {
      const user = await this.transactionService.run(async (manager) => {
        const userRepository = manager.getRepository(User);

        const accountRepository = manager.getRepository(AuthAccount);

        const newUser = userRepository.create({
          mobile: null,
          email: googleUser.email,
          firstName: googleUser.firstName,
          lastName: googleUser.lastName,
          role: UserRole.CUSTOMER,
        });

        const savedUser = await userRepository.save(newUser);

        const account = accountRepository.create({
          userId: savedUser.id,
          provider: AuthProvider.GOOGLE,
          providerAccountId: googleUser.providerAccountId,
          passwordHash: null,
        });

        await accountRepository.save(account);

        return savedUser;
      });

      return this.buildAuthResponse(user);
    } catch (error: unknown) {
      if (this.isUniqueConstraintViolation(error)) {
        throw new ConflictException(
          'امکان ایجاد حساب با اطلاعات واردشده وجود ندارد',
        );
      }

      throw error;
    }
  }

  /**
   * Links a verified Google account to the currently authenticated user.
   *
   * This operation requires an authenticated user and explicit user action.
   * Google accounts are never automatically linked based only on matching
   * email addresses.
   *
   * @param userId Authenticated application user ID.
   * @param credential Google ID token.
   * @returns Result describing the successful account link.
   *
   * @throws UnauthorizedException When the current user does not exist
   * or is inactive.
   * @throws ConflictException When the Google account is already linked.
   */
  async linkGoogleAccount(userId: number, credential: string) {
    const user = await this.userRepository.findOne({
      where: {
        id: userId,
      },
    });

    if (!user) {
      throw new UnauthorizedException('کاربر پیدا نشد');
    }

    this.assertUserActive(user);

    const googleUser = await this.googleAuthProvider.verify(credential);

    const existingAccount = await this.authAccountRepository.findOne({
      where: {
        provider: AuthProvider.GOOGLE,
        providerAccountId: googleUser.providerAccountId,
      },
    });

    if (existingAccount) {
      if (existingAccount.userId === user.id) {
        throw new ConflictException(
          'این حساب گوگل از قبل به حساب شما متصل است',
        );
      }

      throw new ConflictException(
        'این حساب گوگل قبلاً به کاربر دیگری متصل شده است',
      );
    }

    try {
      const account = this.authAccountRepository.create({
        userId: user.id,
        provider: AuthProvider.GOOGLE,
        providerAccountId: googleUser.providerAccountId,
        passwordHash: null,
      });

      await this.authAccountRepository.save(account);

      return {
        linked: true,
        provider: AuthProvider.GOOGLE,
      };
    } catch (error: unknown) {
      if (this.isUniqueConstraintViolation(error)) {
        throw new ConflictException(
          'این حساب گوگل در حال حاضر به یک حساب کاربری متصل است',
        );
      }

      throw error;
    }
  }

  /**
   * Returns the authenticated user's current profile.
   *
   * The user is loaded from the database so that inactive or deleted
   * accounts cannot continue using protected application flows solely
   * because they possess an otherwise valid JWT.
   *
   * @param userId Authenticated user ID.
   * @returns Serialized user information.
   */
  async me(userId: number) {
    const user = await this.userRepository.findOne({
      where: {
        id: userId,
      },
    });

    if (!user) {
      throw new UnauthorizedException('کاربر پیدا نشد');
    }

    this.assertUserActive(user);

    return this.serializeUser(user);
  }

  /**
   * Changes the password of an authenticated password-based account.
   *
   * The current password must be verified before the new password is
   * hashed and persisted. Accounts authenticated exclusively through
   * external providers cannot use this operation.
   *
   * @param userId - Authenticated user ID.
   * @param dto - Current and new password values.
   * @returns Confirmation that the password was changed.
   * @throws BadRequestException When the account has no password
   * authentication, the current password is invalid, or the new password
   * matches the current password.
   */
  async changePassword(userId: number, dto: ChangePasswordDto) {
    const account = await this.authAccountRepository.findOne({
      where: {
        userId,
        provider: AuthProvider.PASSWORD,
      },
    });

    if (!account?.passwordHash) {
      throw new BadRequestException(
        'برای این حساب امکان تغییر رمز عبور وجود ندارد',
      );
    }

    const currentPasswordIsValid = await this.hashingService.verify(
      account.passwordHash,
      dto.currentPassword,
    );

    if (!currentPasswordIsValid) {
      throw new BadRequestException('رمز عبور فعلی صحیح نیست');
    }

    const newPasswordMatchesCurrent = await this.hashingService.verify(
      account.passwordHash,
      dto.newPassword,
    );

    if (newPasswordMatchesCurrent) {
      throw new BadRequestException(
        'رمز عبور جدید باید با رمز عبور فعلی متفاوت باشد',
      );
    }

    account.passwordHash = await this.hashingService.hash(dto.newPassword);

    await this.authAccountRepository.save(account);

    return {
      changed: true,
    };
  }

  /**
   * Returns whether the authenticated user has password authentication enabled.
   *
   * @param userId - Authenticated user ID.
   * @returns Whether a password credential exists for the user.
   * @throws UnauthorizedException If the user does not exist or is inactive.
   */
  async getPasswordStatus(userId: number): Promise<{ hasPassword: boolean }> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('کاربر پیدا نشد');
    }

    this.assertUserActive(user);

    const passwordAccount = await this.authAccountRepository.findOne({
      where: {
        userId,
        provider: AuthProvider.PASSWORD,
      },
    });

    return {
      hasPassword: Boolean(passwordAccount?.passwordHash),
    };
  }

  /**
   * Sets the first password for an authenticated account.
   *
   * @remarks
   * This operation is intended for accounts initially created through
   * OTP or Google authentication. It never overwrites an existing password.
   *
   * @param userId - Authenticated user ID.
   * @param dto - New password data.
   * @returns Confirmation that password authentication was enabled.
   * @throws UnauthorizedException If the user does not exist or is inactive.
   * @throws ConflictException If the user already has a password.
   */
  async setPassword(userId: number, dto: SetPasswordDto) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('کاربر پیدا نشد');
    }

    this.assertUserActive(user);

    const existingPasswordAccount = await this.authAccountRepository.findOne({
      where: {
        userId,
        provider: AuthProvider.PASSWORD,
      },
    });

    if (existingPasswordAccount?.passwordHash) {
      throw new ConflictException(
        'برای حساب شما رمز عبور از قبل تعریف شده است. از بخش تغییر رمز عبور استفاده کنید',
      );
    }

    const passwordHash = await this.hashingService.hash(dto.newPassword);

    const passwordAccount =
      existingPasswordAccount ??
      this.authAccountRepository.create({
        userId,
        provider: AuthProvider.PASSWORD,
        providerAccountId: null,
      });

    passwordAccount.passwordHash = passwordHash;

    try {
      await this.authAccountRepository.save(passwordAccount);

      return {
        configured: true,
      };
    } catch (error: unknown) {
      if (this.isUniqueConstraintViolation(error)) {
        throw new ConflictException(
          'برای حساب شما رمز عبور از قبل تعریف شده است',
        );
      }

      throw error;
    }
  }

  /**
   * Builds the common authentication response.
   *
   * @param user Authenticated user.
   * @returns JWT access token and serialized user.
   */
  private async buildAuthResponse(user: User) {
    this.assertUserActive(user);

    const accessToken = await this.issueAccessToken(user);

    return {
      accessToken,
      tokenType: 'Bearer',
      user: this.serializeUser(user),
    };
  }

  /**
   * Issues a stateless JWT access token.
   *
   * @param user User represented by the token.
   * @returns Signed JWT access token.
   */
  private async issueAccessToken(user: User): Promise<string> {
    const payload: JwtPayload = {
      sub: user.id,
      role: user.role,
      type: 'access',
    };

    return this.jwtService.signAsync(payload);
  }

  /**
   * Serializes a user for authentication responses.
   *
   * Authentication-provider credentials and sensitive persistence fields
   * are intentionally excluded.
   *
   * @param user User entity.
   * @returns Safe public user representation.
   */
  private serializeUser(user: User) {
    return {
      id: user.id,
      mobile: user.mobile,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    };
  }

  /**
   * Ensures that a user account is active.
   *
   * @param user User entity.
   *
   * @throws UnauthorizedException When the account is not active.
   */
  private assertUserActive(user: User): void {
    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('حساب کاربری فعال نیست');
    }
  }

  /**
   * Finds a user using a normalized mobile number or email address.
   *
   * @param mobile Normalized mobile number.
   * @param email Normalized email address.
   * @returns Matching user or null.
   */
  private async findUserByIdentifier(
    mobile: string | null,
    email: string | null,
  ): Promise<User | null> {
    if (mobile) {
      return this.userRepository.findOne({
        where: {
          mobile,
        },
      });
    }

    if (email) {
      return this.userRepository.findOne({
        where: {
          email,
        },
      });
    }

    return null;
  }

  /**
   * Normalizes a mobile number before database lookup.
   *
   * @param mobile Raw mobile number.
   * @returns Normalized mobile number.
   */
  private normalizeMobile(mobile?: string): string {
    return mobile?.trim() || '';
  }

  /**
   * Normalizes an email address before database lookup.
   *
   * @param email Raw email address.
   * @returns Normalized email address or null.
   */
  private normalizeEmail(email?: string): string | null {
    if (!email) {
      return null;
    }

    const normalized = email.trim().toLowerCase();

    return normalized || null;
  }

  /**
   * Determines whether a database error represents a MySQL duplicate-key
   * violation.
   *
   * MySQL reports duplicate unique-key violations using `ER_DUP_ENTRY`
   * and numeric error code `1062`.
   *
   * @param error Error thrown by the database driver.
   * @returns `true` when the error represents a duplicate-key violation.
   */
  private isUniqueConstraintViolation(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }

    const driverError = error.driverError as {
      code?: string | number;
      errno?: number;
    };

    return driverError.code === 'ER_DUP_ENTRY' || driverError.errno === 1062;
  }

  /**
   * Returns the authentication methods currently available to clients.
   *
   * This information is safe to expose publicly and is intended for
   * frontend applications to determine which authentication options
   * should be displayed.
   *
   * @returns Current authentication method availability.
   */
  async getAuthenticationMethods() {
    return this.authPolicyService.getAvailableMethods();
  }

  /**
   * Updates the authentication policies of the application.
   *
   * @remarks
   * This method delegates the policy update operation to
   * {@link AuthPolicyService}.
   *
   * Access to the corresponding controller endpoint must be
   * restricted to users with the ADMIN role.
   *
   * @param dto - The authentication policy configuration to apply.
   *
   * @returns A promise containing the updated authentication policy.
   *
   * @throws BadRequestException If the provided policy configuration
   * is invalid.
   *
   * @see AuthPolicyService.updatePolicy
   * @see UpdateAuthPolicyDto
   */
  async updateAuthenticationPolicy(dto: UpdateAuthPolicyDto) {
    return this.authPolicyService.updatePolicy(dto);
  }
}
