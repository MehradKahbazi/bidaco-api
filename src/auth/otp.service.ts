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

@Injectable()
/**
 * Manages hashed, short-lived, single-use OTP requests.
 *
 * A new request invalidates previous active requests for the same mobile and
 * purpose, while verification enforces expiration and an attempt limit.
 */
export class OtpService {
  private readonly otpTtlMs = 2 * 60 * 1000;
  private readonly maxAttempts = 5;

  constructor(
    @InjectRepository(OtpRequest)
    private readonly otpRepository: Repository<OtpRequest>,

    private readonly hashingService: HashingService,
  ) {}

  /**
   * Stores a newly generated OTP hash and returns only its expiration time.
   */
  async requestOtp(
    mobile: string,
    purpose: OtpPurpose,
  ): Promise<{ expiresAt: Date }> {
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

    // Development only.
    // Replace with SmsProvider before production.
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[OTP] ${mobile} -> ${code}`);
    }

    return {
      expiresAt,
    };
  }

  /**
   * Validates and consumes the newest active OTP inside the caller's
   * transaction.
   *
   * Failed attempts are persisted so the maximum-attempt rule cannot be
   * bypassed by repeating invalid requests.
   */
  async verifyOtp(
    manager: EntityManager,
    mobile: string,
    code: string,
    purpose: OtpPurpose,
  ): Promise<OtpRequest> {
    const repository = manager.getRepository(OtpRequest);

    const otp = await repository.findOne({
      where: {
        mobile,
        purpose,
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

  private generateCode(): string {
    return randomInt(100000, 1000000).toString();
  }
}
