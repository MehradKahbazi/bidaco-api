import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { QueryFailedError, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';

import { User } from '../users/entities/user.entity';
import { UserStatus } from '../users/enums/user-status.enum';

import { AuthAccount, AuthProvider } from './entities/auth-account.entity';

import { OtpPurpose } from './enums/otp-purpose.enum';

import { RegisterPasswordDto } from './dto/register-password.dto';
import { LoginPasswordDto } from './dto/login-password.dto';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { GoogleLoginDto } from './dto/google-login.dto';

import { OtpService } from './otp.service';
import { GoogleAuthProvider } from './providers/google-auth.provider';

import { HashingService } from '../common/security/hashing.service';
import { TransactionService } from '../common/database/transaction.service';

import { JwtPayload } from './interfaces/jwt-payload.interface';

/**
 * Coordinates credential authentication, external identity login,
 * OTP authentication flows, account persistence, and access-token issuance.
 *
 * The authentication system is stateless and uses JWT access tokens.
 *
 * OTP authentication automatically determines its purpose on the server:
 *
 * - Existing mobile number → LOGIN
 * - Unknown mobile number → REGISTER
 *
 * The client never supplies the OTP purpose.
 *
 * @class AuthService
 */
@Injectable()
export class AuthService {
  /**
   * Creates an instance of AuthService.
   *
   * @param userRepository Repository used to access users.
   * @param authAccountRepository Repository used to access authentication accounts.
   * @param jwtService Service responsible for JWT creation.
   * @param hashingService Service responsible for password and OTP hashing.
   * @param otpService Service responsible for OTP generation and verification.
   * @param googleAuthProvider Provider responsible for Google credential verification.
   * @param transactionService Shared database transaction service.
   * @param configService Application configuration service.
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
  ) {}

  /**
   * Registers a new user using a password-based authentication account.
   *
   * A user may register with either a mobile number or an email address.
   * The initial lookup provides a fast conflict response, while the database
   * unique constraints remain the final protection against concurrent
   * registrations.
   *
   * @param dto Password registration data.
   * @returns Authentication result containing the new user and JWT access token.
   * @throws BadRequestException When neither mobile nor email is provided.
   * @throws ConflictException When the identifier is already registered,
   * including concurrent duplicate-registration attempts.
   */
  async registerPassword(dto: RegisterPasswordDto) {
    const mobile = this.normalizeMobile(dto.mobile);
    const email = this.normalizeEmail(dto.email);

    if (!mobile && !email) {
      throw new BadRequestException('Either mobile or email is required');
    }

    const existingUser = await this.findUserByIdentifier(mobile, email);

    if (existingUser) {
      throw new ConflictException(
        'An account already exists with this mobile or email',
      );
    }

    const passwordHash = await this.hashingService.hash(dto.password);

    try {
      const user = await this.transactionService.run(async (manager) => {
        const userRepository = manager.getRepository(User);
        const accountRepository = manager.getRepository(AuthAccount);

        const newUser = userRepository.create({
          mobile,
          email,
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
          'An account already exists with this mobile or email',
        );
      }

      throw error;
    }
  }

  /**
   * Authenticates a user using a password.
   *
   * Exactly one identifier, mobile or email, must be supplied.
   *
   * @param dto Password login credentials.
   * @returns Authentication response containing a JWT access token and user.
   *
   * @throws BadRequestException When zero or multiple identifiers are supplied.
   * @throws UnauthorizedException When credentials are invalid or the user is inactive.
   */
  async loginPassword(dto: LoginPasswordDto) {
    const mobile = this.normalizeMobile(dto.mobile);
    const email = this.normalizeEmail(dto.email);

    const hasMobile = !!mobile;
    const hasEmail = !!email;

    if ((hasMobile && hasEmail) || (!hasMobile && !hasEmail)) {
      throw new BadRequestException('Provide exactly one of mobile or email');
    }

    const user = await this.findUserByIdentifier(mobile, email);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    this.assertUserActive(user);

    const account = await this.authAccountRepository.findOne({
      where: {
        userId: user.id,
        provider: AuthProvider.PASSWORD,
      },
    });

    if (!account || !account.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await this.hashingService.verify(
      account.passwordHash,
      dto.password,
    );

    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.buildAuthResponse(user);
  }

  /**
   * Starts a mobile OTP authentication flow.
   *
   * The authentication purpose is determined automatically by the backend:
   *
   * - Existing user → LOGIN
   * - Non-existing user → REGISTER
   *
   * The client is never allowed to choose the authentication purpose.
   *
   * @param dto Mobile OTP request data.
   * @returns OTP expiration timestamp.
   *
   * @throws ConflictException When the existing-user state conflicts with
   * the requested authentication flow.
   * @throws UnauthorizedException When an existing user is inactive.
   */
  async requestOtp(dto: RequestOtpDto) {
    const mobile = this.normalizeMobile(dto.mobile);

    const existingUser = await this.userRepository.findOne({
      where: {
        mobile,
      },
    });

    /**
     * Determine the OTP purpose entirely on the server.
     */
    const purpose = existingUser ? OtpPurpose.LOGIN : OtpPurpose.REGISTER;

    /**
     * Existing users must be active before a login OTP can be issued.
     */
    if (existingUser) {
      this.assertUserActive(existingUser);
    }

    return this.otpService.requestOtp(mobile, purpose);
  }

  /**
   * Verifies a mobile OTP and completes either registration or login.
   *
   * The OTP purpose is resolved from the OTP record stored in the database.
   * The client does not provide or control the purpose.
   *
   * @param dto Mobile OTP verification data.
   * @returns Authentication response containing a JWT access token and user.
   *
   * @throws UnauthorizedException When the user cannot be authenticated.
   * @throws ConflictException When an OTP registration races with another
   * account creation.
   */
  async verifyOtp(dto: VerifyOtpDto) {
    const mobile = this.normalizeMobile(dto.mobile);

    return this.transactionService.run(async (manager) => {
      /**
       * OtpService finds the latest active OTP and determines its purpose
       * from the persisted OTP record.
       */
      const otp = await this.otpService.verifyOtp(manager, mobile, dto.code);

      const userRepository = manager.getRepository(User);

      /**
       * Registration flow.
       *
       * The OTP itself acts as the authentication mechanism, so an
       * AuthAccount is not created here.
       */
      if (otp.purpose === OtpPurpose.REGISTER) {
        const existingUser = await userRepository.findOne({
          where: {
            mobile,
          },
          withDeleted: false,
        });

        if (existingUser) {
          throw new ConflictException(
            'An account already exists with this mobile',
          );
        }

        const user = userRepository.create({
          mobile,
          email: null,
          firstName: null,
          lastName: null,
        });

        const savedUser = await userRepository.save(user);

        return this.buildAuthResponse(savedUser);
      }

      /**
       * Login flow.
       *
       * The user must still exist and remain active when the OTP is consumed.
       */
      const user = await userRepository.findOne({
        where: {
          mobile,
        },
      });

      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      this.assertUserActive(user);

      return this.buildAuthResponse(user);
    });
  }

  /**
   * Authenticates a user using a verified Google identity.
   *
   * If the Google account is already linked to an application user, that user
   * is authenticated directly.
   *
   * If the Google account is not linked yet, the verified Google email is
   * checked against existing users. Automatic account linking is intentionally
   * avoided when the email already belongs to another authentication flow.
   *
   * User and Google authentication-account creation are performed inside a
   * transaction to prevent partial account creation.
   *
   * Database unique constraints remain the final protection against concurrent
   * account-creation requests.
   *
   * @param dto Google authentication credential.
   * @returns Authentication result containing the user and JWT access token.
   *
   * @throws UnauthorizedException When the Google identity is invalid or the
   * associated user is inactive.
   *
   * @throws ConflictException When the Google email already belongs to an
   * existing account or a concurrent request creates the same account first.
   */
  async googleLogin(dto: GoogleLoginDto) {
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
          'حساب گوگل یا ایمیل واردشده هم‌زمان توسط درخواست دیگری ثبت شده است',
        );
      }

      throw error;
    }
  }

  /**
   * Returns the active user associated with an authenticated user ID.
   *
   * @param userId Authenticated user ID.
   * @returns Serialized user information.
   *
   * @throws UnauthorizedException When the user does not exist or is inactive.
   */
  async me(userId: number) {
    const user = await this.userRepository.findOne({
      where: {
        id: userId,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    this.assertUserActive(user);

    return this.serializeUser(user);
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
   * @param user User receiving the access token.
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
   * Sensitive authentication fields are intentionally excluded.
   *
   * @param user User entity.
   * @returns Public user representation.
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
      throw new UnauthorizedException('User account is not active');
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

    return email.trim().toLowerCase();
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
}
