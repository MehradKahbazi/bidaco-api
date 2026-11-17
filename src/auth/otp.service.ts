import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomInt } from 'crypto';
import { EntityManager, Repository } from 'typeorm';

import { OtpRequest } from './entities/otp-request.entity';
import { OtpPurpose } from './enums/otp-purpose.enum';
import { HashingService } from '../common/security/hashing.service';

/**
 * Result of an OTP verification attempt.
 *
 * Failed attempts are returned instead of thrown so the surrounding
 * transaction can commit the updated attempt counter.
 */
export type OtpVerificationResult =
  | {
      verified: true;
      otp: OtpRequest;
    }
  | {
      verified: false;
      reason: 'INVALID_CODE' | 'MAX_ATTEMPTS';
    };

/**
 * Handles OTP generation, persistence, rate limiting, expiration,
 * attempt tracking, and one-time consumption.
 *
 * OTP authentication remains stateless at the JWT layer while OTP state
 * itself is persisted temporarily in the database.
 *
 * @class OtpService
 */
@Injectable()
export class OtpService {
  /**
   * Maximum amount of time an OTP remains valid.
   */
  private readonly otpTtlMs = 2 * 60 * 1000;

  /**
   * Maximum number of verification attempts for a single OTP.
   */
  private readonly maxAttempts = 5;

  /**
   * Minimum interval between OTP requests for the same mobile number.
   */
  private readonly requestCooldownMs = 60 * 1000;

  /**
   * Rolling time window used for OTP request rate limiting.
   */
  private readonly requestWindowMs = 15 * 60 * 1000;

  /**
   * Maximum OTP requests allowed within the rolling request window.
   */
  private readonly maxRequestsPerWindow = 5;

  /**
   * Creates an OTP service.
   *
   * @param otpRepository Repository used for OTP persistence.
   * @param hashingService Service used to hash and verify OTP codes.
   */
  constructor(
    @InjectRepository(OtpRequest)
    private readonly otpRepository: Repository<OtpRequest>,
    private readonly hashingService: HashingService,
  ) {}

  /**
   * Creates and persists a new OTP request.
   *
   * Existing active OTP requests for the same mobile number are invalidated
   * before the new OTP is stored.
   *
   * @param mobile Normalized mobile number.
   * @param purpose Authentication purpose determined by AuthService.
   * @returns Expiration timestamp of the generated OTP.
   * @throws HttpException When the mobile number exceeds the request rate limit.
   */
  async requestOtp(
    mobile: string,
    purpose: OtpPurpose,
  ): Promise<{ expiresAt: Date }> {
    await this.assertRequestAllowed(mobile);
    await this.invalidateActiveOtps(mobile);

    const code = this.generateCode();
    const codeHash = await this.hashingService.hash(code);
    const expiresAt = new Date(Date.now() + this.otpTtlMs);

    const otp = this.otpRepository.create({
      mobile,
      purpose,
      codeHash,
      expiresAt,
      attempts: 0,
      usedAt: null,
    });

    await this.otpRepository.save(otp);

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[OTP] ${mobile} -> ${code}`);
    }

    return { expiresAt };
  }

  /**
   * Verifies an OTP code and consumes it exactly once.
   *
   * Failed verification attempts are returned as a result instead of
   * throwing an exception. This allows the surrounding transaction
   * to commit the updated attempt counter.
   *
   * A pessimistic write lock prevents concurrent requests from consuming
   * or modifying the same OTP request simultaneously.
   *
   * @param manager Transaction-scoped entity manager.
   * @param mobile Normalized mobile number.
   * @param code Six-digit OTP code submitted by the client.
   * @returns Verification result containing either the consumed OTP
   * or the failure reason.
   * @throws BadRequestException When no active OTP exists or it has expired.
   */
  async verifyOtp(
    manager: EntityManager,
    mobile: string,
    code: string,
  ): Promise<OtpVerificationResult> {
    const repository = manager.getRepository(OtpRequest);

    const otp = await repository
      .createQueryBuilder('otp')
      .setLock('pessimistic_write')
      .where('otp.mobile = :mobile', { mobile })
      .andWhere('otp.used_at IS NULL')
      .orderBy('otp.created_at', 'DESC')
      .getOne();

    if (!otp) {
      throw new BadRequestException('No active OTP request found');
    }

    if (otp.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('OTP has expired');
    }

    if (otp.attempts >= this.maxAttempts) {
      return {
        verified: false,
        reason: 'MAX_ATTEMPTS',
      };
    }

    const valid = await this.hashingService.verify(otp.codeHash, code);

    if (!valid) {
      otp.attempts += 1;

      await repository.save(otp);

      return {
        verified: false,
        reason:
          otp.attempts >= this.maxAttempts ? 'MAX_ATTEMPTS' : 'INVALID_CODE',
      };
    }

    otp.usedAt = new Date();

    await repository.save(otp);

    return {
      verified: true,
      otp,
    };
  }

  /**
   * Verifies whether another OTP request is currently allowed.
   *
   * Two limits are enforced:
   *
   * 1. A short cooldown after the latest request.
   * 2. A maximum number of requests within a rolling time window.
   *
   * @param mobile Normalized mobile number.
   * @throws HttpException When either rate limit is exceeded.
   */
  private async assertRequestAllowed(mobile: string): Promise<void> {
    const now = Date.now();

    const latestRequest = await this.otpRepository.findOne({
      where: { mobile },
      order: { createdAt: 'DESC' },
    });

    if (latestRequest) {
      const elapsedMs = now - latestRequest.createdAt.getTime();

      if (elapsedMs < this.requestCooldownMs) {
        const retryAfterSeconds = Math.ceil(
          (this.requestCooldownMs - elapsedMs) / 1000,
        );

        throw new HttpException(
          `Please wait ${retryAfterSeconds} seconds before requesting another OTP`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const windowStart = new Date(now - this.requestWindowMs);

    const requestCount = await this.otpRepository
      .createQueryBuilder('otp')
      .where('otp.mobile = :mobile', { mobile })
      .andWhere('otp.created_at >= :windowStart', { windowStart })
      .getCount();

    if (requestCount >= this.maxRequestsPerWindow) {
      throw new HttpException(
        'Too many OTP requests. Please try again later',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /**
   * Invalidates all currently active OTP requests for a mobile number.
   *
   * Only the `usedAt` state is changed; OTP records remain available
   * for auditing and rate-limit calculations.
   *
   * @param mobile Normalized mobile number.
   */
  private async invalidateActiveOtps(mobile: string): Promise<void> {
    await this.otpRepository
      .createQueryBuilder()
      .update(OtpRequest)
      .set({ usedAt: new Date() })
      .where('mobile = :mobile', { mobile })
      .andWhere('used_at IS NULL')
      .execute();
  }

  /**
   * Generates a cryptographically secure six-digit OTP.
   *
   * @returns Six-digit numeric OTP.
   */
  private generateCode(): string {
    return randomInt(100000, 1000000).toString();
  }
}
