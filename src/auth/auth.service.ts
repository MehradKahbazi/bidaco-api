import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';

import { User } from '../users/entities/user.entity';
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
import { UserStatus } from '../users/enums/user-status.enum';

@Injectable()
/**
 * Coordinates credential authentication, external identity login, OTP flows,
 * account persistence, and access-token issuance.
 *
 * User and authentication-account writes that must succeed together are
 * executed through the shared transaction service.
 */
export class AuthService {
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

    private readonly configService: ConfigService,
  ) {}

  /**
   * Creates a user and password account after normalizing and checking its
   * unique identifier.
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
  }

  /**
   * Validates exactly one password identifier and returns an access response.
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
   * Starts a mobile OTP flow after applying purpose-specific account checks.
   */
  async requestOtp(dto: RequestOtpDto) {
    const mobile = this.normalizeMobile(dto.mobile);

    if (dto.purpose === OtpPurpose.REGISTER) {
      const existingUser = await this.userRepository.findOne({
        where: { mobile },
      });

      if (existingUser) {
        throw new ConflictException(
          'An account already exists with this mobile',
        );
      }
    }

    if (dto.purpose === OtpPurpose.LOGIN) {
      const existingUser = await this.userRepository.findOne({
        where: { mobile },
      });

      if (!existingUser) {
        throw new UnauthorizedException('Invalid mobile number');
      }

      this.assertUserActive(existingUser);
    }

    return this.otpService.requestOtp(mobile, dto.purpose);
  }

  /**
   * Verifies an OTP and completes either mobile registration or login.
   */
  async verifyOtp(dto: VerifyOtpDto) {
    const mobile = this.normalizeMobile(dto.mobile);

    return this.transactionService.run(async (manager) => {
      const otp = await this.otpService.verifyOtp(
        manager,
        mobile,
        dto.code,
        dto.purpose,
      );

      if (otp.purpose === OtpPurpose.REGISTER) {
        const userRepository = manager.getRepository(User);

        // const accountRepository = manager.getRepository(AuthAccount);

        const existingUser = await userRepository.findOne({
          where: { mobile },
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

        // OTP registration itself does not
        // create an AuthAccount.
        //
        // The OTP is the authentication
        // mechanism for this login/register flow.
        //
        // If the user later sets a password,
        // a PASSWORD AuthAccount is created.

        return this.buildAuthResponse(savedUser);
      }

      const userRepository = manager.getRepository(User);

      const user = await userRepository.findOne({
        where: { mobile },
      });

      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      this.assertUserActive(user);

      return this.buildAuthResponse(user);
    });
  }

  /**
   * Verifies a Google identity and creates its account atomically when needed.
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
        'An account already exists with this email. Sign in using the existing method and link Google from your account.',
      );
    }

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
  }

  /**
   * Returns the active serialized user associated with an authenticated ID.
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
   * Creates the response shared by all successful authentication flows.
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

  private async issueAccessToken(user: User): Promise<string> {
    const payload: JwtPayload = {
      sub: user.id,
      role: user.role,
      type: 'access',
    };

    return this.jwtService.signAsync(payload);
  }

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

  private assertUserActive(user: User): void {
    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('User account is not active');
    }
  }

  private async findUserByIdentifier(
    mobile: string | null,
    email: string | null,
  ): Promise<User | null> {
    if (mobile) {
      return this.userRepository.findOne({
        where: { mobile },
      });
    }

    if (email) {
      return this.userRepository.findOne({
        where: { email },
      });
    }

    return null;
  }

  private normalizeMobile(mobile?: string): string {
    return mobile?.trim() || '';
  }

  private normalizeEmail(email?: string): string | null {
    if (!email) {
      return null;
    }

    return email.trim().toLowerCase();
  }
}
