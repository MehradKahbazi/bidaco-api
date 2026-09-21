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

import { OtpRequest } from './entities/otp-request.entity';
import { OtpPurpose } from './enums/otp-purpose.enum';

import { HashingService } from '../common/security/hashing.service';

/**
 * Manages hashed, short-lived, single-use OTP requests.
 *
 * The service is responsible for:
 *
 * - OTP generation
 * - Secure OTP hashing
 * - OTP expiration
 * - OTP request throttling
 * - OTP request invalidation
 * - OTP verification
 * - Verification attempt limits
 *
 * The authentication purpose is stored with the OTP request, but it is
 * determined by AuthService and never supplied directly by the client.
 *
 * OTP request throttling is currently implemented using the
 * `otp_requests` table and does not require an external cache.
 *
 * @class OtpService
 */
@Injectable()
export class OtpService {
  /**
   * OTP validity period.
   *
   * @default 2 minutes
   */
  private readonly otpTtlMs = 2 * 60 * 1000;

  /**
   * Maximum number of verification attempts allowed for one OTP.
   *
   * @default 5
   */
  private readonly maxAttempts = 5;

  /**
   * Minimum time required between OTP requests for the same mobile number.
   *
   * @default 60 seconds
   */
  private readonly requestCooldownMs = 60 * 1000;

  /**
   * Rolling time window used for OTP request throttling.
   *
   * @default 15 minutes
   */
  private readonly requestWindowMs = 15 * 60 * 1000;

  /**
   * Maximum OTP requests allowed for one mobile number
   * within the configured rolling window.
   *
   * @default 5 requests
   */
  private readonly maxRequestsPerWindow = 5;

  /**
   * Creates an instance of OtpService.
   *
   * @param otpRepository Repository used to persist OTP requests.
   * @param hashingService Service responsible for secure OTP hashing.
   */
  constructor(
    @InjectRepository(OtpRequest)
    private readonly otpRepository: Repository<OtpRequest>,

    private readonly hashingService: HashingService,
  ) {}

  /**
   * Creates and persists a new OTP request.
   *
   * The OTP purpose is supplied by the authentication service after it
   * determines whether the mobile number belongs to an existing user.
   *
   * Before generating a new OTP, request throttling is applied.
   *
   * A successful request invalidates previously active OTPs for the same
   * mobile number and purpose.
   *
   * The generated OTP code is never returned from this method.
   *
   * @param mobile Mobile number receiving the OTP.
   * @param purpose Authentication purpose determined by the backend.
   * @returns OTP expiration timestamp.
   *
   * @throws HttpException With HTTP 429 when an OTP request limit is exceeded.
   */
  async requestOtp(
    mobile: string,
    purpose: OtpPurpose,
  ): Promise<{ expiresAt: Date }> {
    await this.assertRequestAllowed(mobile);

    await this.invalidateActiveOtps(mobile, purpose);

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
     * Development-only OTP output.
     *
     * A real SMS provider should replace this before production.
     */
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[OTP] ${mobile} -> ${code}`);
    }

    return {
      expiresAt,
    };
  }

  /**
   * Verifies and consumes the newest active OTP for a mobile number.
   *
   * The authentication purpose is intentionally not accepted as an argument.
   * It is read from the persisted OTP record, preventing the client from
   * changing REGISTER into LOGIN or vice versa.
   *
   * Verification is executed inside the transaction supplied by the caller.
   *
   * Failed verification attempts are persisted so the attempt limit
   * cannot be bypassed by repeatedly submitting invalid codes.
   *
   * @param manager Transaction-scoped TypeORM entity manager.
   * @param mobile Mobile number associated with the OTP.
   * @param code Submitted six-digit OTP code.
   * @returns The successfully consumed OTP entity.
   *
   * @throws BadRequestException When no active OTP exists or the OTP
   * has expired.
   * @throws HttpException When the maximum verification attempts
   * have been reached.
   * @throws UnauthorizedException When the submitted OTP is invalid.
   */
  async verifyOtp(
    manager: EntityManager,
    mobile: string,
    code: string,
  ): Promise<OtpRequest> {
    const repository = manager.getRepository(OtpRequest);

    /**
     * Find the newest unused OTP regardless of its purpose.
     *
     * Purpose is intentionally read from the database instead of being
     * accepted from the client.
     */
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

    /**
     * Mark the OTP as consumed before returning it.
     *
     * This guarantees that the same OTP cannot be reused.
     */
    otp.usedAt = new Date();

    await repository.save(otp);

    return otp;
  }

  /**
   * Ensures that a mobile number has not exceeded the OTP request limits.
   *
   * Two protections are applied:
   *
   * 1. Cooldown:
   *    A mobile number cannot request another OTP within 60 seconds
   *    of its previous request.
   *
   * 2. Rolling window:
   *    A mobile number cannot create more than five OTP requests
   *    within a fifteen-minute period.
   *
   * The limits are intentionally applied across OTP purposes rather than
   * separately for LOGIN and REGISTER. This prevents bypassing the limit
   * by switching authentication states.
   *
   * @param mobile Mobile number requesting an OTP.
   *
   * @throws HttpException With HTTP 429 when a limit is exceeded.
   */
  private async assertRequestAllowed(mobile: string): Promise<void> {
    const now = Date.now();

    /**
     * Find the most recent OTP request for this mobile number.
     *
     * Purpose is intentionally excluded so LOGIN and REGISTER share
     * the same cooldown.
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
   * Invalidates all currently active OTPs for the same mobile number
   * and authentication purpose.
   *
   * Only OTPs that have not already been consumed are invalidated.
   *
   * @param mobile Mobile number associated with the OTPs.
   * @param purpose Authentication purpose of the OTPs.
   */
  private async invalidateActiveOtps(
    mobile: string,
    purpose: OtpPurpose,
  ): Promise<void> {
    await this.otpRepository
      .createQueryBuilder()
      .update(OtpRequest)
      .set({
        usedAt: new Date(),
      })
      .where('mobile = :mobile', {
        mobile,
      })
      .andWhere('purpose = :purpose', {
        purpose,
      })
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
