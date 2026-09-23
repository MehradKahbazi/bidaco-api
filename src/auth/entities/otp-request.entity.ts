import { Column, Entity, Index } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { OtpPurpose } from '../enums/otp-purpose.enum';

/**
 * Persists the lifecycle state of a hashed and expiring OTP request.
 *
 * OTP values are never stored in plain text. Only their Argon2 hash is
 * persisted, while expiration, attempt count, purpose, and consumption
 * state are tracked for authentication security and auditing.
 *
 * @class OtpRequest
 */
@Entity('otp_requests')
@Index(['mobile', 'createdAt'])
@Index(['mobile', 'purpose', 'expiresAt'])
export class OtpRequest extends AppBaseEntity {
  /**
   * Mobile number associated with the OTP request.
   *
   * The value is normalized before persistence by the authentication layer.
   */
  @Column({
    type: 'varchar',
    length: 30,
  })
  mobile: string;

  /**
   * Authentication operation for which the OTP was issued.
   *
   * The client does not control this value. It is determined by the
   * authentication service.
   */
  @Column({
    type: 'enum',
    enum: OtpPurpose,
  })
  purpose: OtpPurpose;

  /**
   * Argon2 hash of the generated OTP.
   *
   * The plain OTP is never persisted.
   */
  @Column({
    name: 'code_hash',
    type: 'varchar',
    length: 255,
  })
  codeHash: string;

  /**
   * Time after which the OTP can no longer be verified.
   */
  @Column({
    name: 'expires_at',
    type: 'datetime',
    precision: 6,
  })
  expiresAt: Date;

  /**
   * Number of failed verification attempts for this OTP.
   */
  @Column({
    type: 'int',
    default: 0,
  })
  attempts: number;

  /**
   * Time at which the OTP was consumed or invalidated.
   *
   * A non-null value means the OTP can no longer be used.
   */
  @Column({
    name: 'used_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  usedAt: Date | null;
}
