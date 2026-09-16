import { Column, Entity, Index } from 'typeorm';
import { AppBaseEntity } from '../../common/database/entities/app-base.entity';
import { OtpPurpose } from '../enums/otp-purpose.enum';
@Entity('otp_requests')
@Index(['mobile', 'createdAt'])
@Index(['mobile', 'purpose', 'expiresAt'])
/**
 * Persists the lifecycle state of a hashed, expiring OTP request.
 */
export class OtpRequest extends AppBaseEntity {
  @Column({ length: 30 }) mobile: string;
  @Column({ type: 'enum', enum: OtpPurpose }) purpose: OtpPurpose;
  @Column({ name: 'code_hash', length: 255 }) codeHash: string;
  @Column({ name: 'expires_at', type: 'datetime', precision: 6 })
  expiresAt: Date;
  @Column({ default: 0 }) attempts: number;
  @Column({ name: 'used_at', type: 'datetime', precision: 6, nullable: true })
  usedAt: Date | null;
}
