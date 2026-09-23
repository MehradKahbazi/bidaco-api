import { Column, Entity } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';

/**
 * Stores application-wide authentication policies.
 *
 * The application currently uses a singleton record for these settings.
 * The record with ID `1` contains all authentication policy flags.
 *
 * Login and registration are intentionally controlled independently so
 * administrators can enable or disable each authentication method for
 * each flow.
 *
 * @class AuthPolicy
 */
@Entity('auth_policies')
export class AuthPolicy extends AppBaseEntity {
  /**
   * Enables password-based login.
   */
  @Column({
    name: 'password_login_enabled',
    type: 'boolean',
    default: true,
  })
  passwordLoginEnabled: boolean;

  /**
   * Enables password-based registration.
   */
  @Column({
    name: 'password_register_enabled',
    type: 'boolean',
    default: true,
  })
  passwordRegisterEnabled: boolean;

  /**
   * Enables mobile OTP login.
   */
  @Column({
    name: 'otp_login_enabled',
    type: 'boolean',
    default: true,
  })
  otpLoginEnabled: boolean;

  /**
   * Enables mobile OTP registration.
   */
  @Column({
    name: 'otp_register_enabled',
    type: 'boolean',
    default: true,
  })
  otpRegisterEnabled: boolean;

  /**
   * Enables Google login.
   */
  @Column({
    name: 'google_login_enabled',
    type: 'boolean',
    default: true,
  })
  googleLoginEnabled: boolean;

  /**
   * Enables Google registration.
   */
  @Column({
    name: 'google_register_enabled',
    type: 'boolean',
    default: true,
  })
  googleRegisterEnabled: boolean;
}
