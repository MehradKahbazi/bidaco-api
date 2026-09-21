import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, Repository } from 'typeorm';
import { randomInt } from 'crypto';

import { HashingService } from '../common/security/hashing.service';
import { OtpRequest } from './entities/otp-request.entity';
import { OtpPurpose } from './enums/otp-purpose.enum';

/**
 * Manages secure, short-lived, single-use OTP requests.
 *
 * Responsibilities include:
 * - OTP generation
 * - OTP hashing
 * - OTP expiration
 * - OTP request cooldown
 * - OTP request rate limiting
 * - Previous OTP invalidation
 * - OTP verification attempt limiting
 * - Single-use OTP enforcement
 *
 * @class OtpService
 */
@Injectable()
export class OtpService {
  /**
   * OTP lifetime in milliseconds.
   *
   * @private
   */
  private readonly otpTtlMs = 2 * 60 * 1000;

  /**
   * Maximum number of verification attempts for one OTP.
   *
   * @private
   */
  private readonly maxAttempts = 5;

  /**
   * Minimum time between two OTP requests for the same mobile number.
   *
   * @private
   */
  private readonly requestCooldownMs = 60 * 1000;

  /**
   * Rolling rate-limit window for OTP requests.
   *
   * @private
   */
  private readonly requestWindowMs = 15 * 60 * 1000;

  /**
   * Maximum number of OTP requests allowed during the rolling window.
   *
   * @private
   */
  private readonly maxRequestsPerWindow = 5;

  /**
   * Creates an OTP service.
   *
   * @param otpRepository Repository used to persist OTP requests.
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
   * The OTP purpose is determined by AuthService and is never supplied
   * directly by the client.
   *
   * @param mobile Normalized mobile number.
   * @param purpose Server-determined OTP purpose.
   * @returns OTP expiration information.
   *
   * @throws HttpException When the request rate limit is exceeded.
   */
  async requestOtp(
    mobile: string,
    purpose: OtpPurpose,
  ): Promise<{ expiresAt: Date }> {
    await this.assertRequestAllowed(mobile);

    /**
     * Only one active OTP should exist for a mobile number at a time.
     *
     * Purpose is intentionally ignored here because it is determined
     * server-side and the newest OTP should always be the only valid one.
     */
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

    /**
     * OTP codes are intentionally logged only outside production.
     *
     * This allows local development without exposing OTPs in production logs.
     */
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[OTP] ${mobile} -> ${code}`);
    }

    return {
      expiresAt,
    };
  }

  /**
   * Verifies the latest active OTP for a mobile number.
   *
   * The OTP purpose is read from the persisted OTP record rather than
   * being accepted from the client.
   *
   * @param manager Transaction-bound TypeORM entity manager.
   * @param mobile Normalized mobile number.
   * @param code OTP code supplied by the client.
   * @returns The verified OTP request.
   *
   * @throws BadRequestException When no active OTP exists or it expired.
   * @throws HttpException When the maximum verification attempts is reached.
   * @throws UnauthorizedException When the OTP code is invalid.
   */
  async verifyOtp(
    manager: EntityManager,
    mobile: string,
    code: string,
  ): Promise<OtpRequest> {
    const repository = manager.getRepository(OtpRequest);

    const otp = await repository.findOne({
      where: {
        mobile,
        usedAt: IsNull(),
      },
      order: {
        createdAt: 'DESC',
      },
    });

    if (!otp) {
      throw new BadRequestException('No active OTP request found');
    }

    if (otp.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('OTP has expired');
    }

    if (otp.attempts >= this.maxAttempts) {
      throw new HttpException(
        'Too many OTP attempts',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const valid = await this.hashingService.verify(otp.codeHash, code);

    if (!valid) {
      otp.attempts += 1;

      await repository.save(otp);

      if (otp.attempts >= this.maxAttempts) {
        throw new HttpException(
          'Too many OTP attempts',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw new UnauthorizedException('Invalid OTP');
    }

    otp.usedAt = new Date();

    await repository.save(otp);

    return otp;
  }

  /**
   * Ensures that the mobile number has not exceeded OTP request limits.
   *
   * Two independent protections are applied:
   *
   * 1. A short cooldown between consecutive requests.
   * 2. A maximum number of requests inside a rolling time window.
   *
   * @param mobile Normalized mobile number.
   *
   * @throws HttpException When a rate limit is exceeded.
   *
   * @private
   */
  private async assertRequestAllowed(mobile: string): Promise<void> {
    const now = Date.now();

    /**
     * Check the most recent OTP request.
     */
    const latestRequest = await this.otpRepository.findOne({
      where: {
        mobile,
      },
      order: {
        createdAt: 'DESC',
      },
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

    /**
     * Count all OTP requests created during the rolling window.
     */
    const windowStart = new Date(now - this.requestWindowMs);

    const requestCount = await this.otpRepository
      .createQueryBuilder('otp')
      .where('otp.mobile = :mobile', {
        mobile,
      })
      .andWhere('otp.created_at >= :windowStart', {
        windowStart,
      })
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
   * Purpose is intentionally not part of this query because the backend
   * treats the latest OTP as the only active authentication challenge.
   *
   * @param mobile Normalized mobile number.
   *
   * @private
   */
  private async invalidateActiveOtps(mobile: string): Promise<void> {
    await this.otpRepository
      .createQueryBuilder()
      .update(OtpRequest)
      .set({
        usedAt: new Date(),
      })
      .where('mobile = :mobile', {
        mobile,
      })
      .andWhere('used_at IS NULL')
      .execute();
  }

  /**
   * Generates a cryptographically secure six-digit OTP.
   *
   * @returns Six-digit OTP code.
   *
   * @private
   */
  private generateCode(): string {
    return randomInt(100000, 1000000).toString();
  }
}
