import { Column, Entity } from 'typeorm';

import { AppBaseEntity } from '../../common/database/entities/app-base.entity';

/**
 * Stores application-wide authentication policies.
 *
 * The application uses a singleton record with ID `1`.
 * Each authentication method has independent login and registration
 * switches so administrators can control the available authentication
 * flows without changing application code.
 *
 * @class AuthPolicy
 */
@Entity('auth_policies')
export class AuthPolicy extends AppBaseEntity {
  /**
   * Indicates whether password-based login is enabled.
   */
  @Column({
    name: 'password_login_enabled',
    type: 'boolean',
    default: true,
  })
  passwordLoginEnabled: boolean;

  /**
   * Indicates whether password-based registration is enabled.
   */
  @Column({
    name: 'password_register_enabled',
    type: 'boolean',
    default: true,
  })
  passwordRegisterEnabled: boolean;

  /**
   * Indicates whether OTP-based login is enabled.
   */
  @Column({
    name: 'otp_login_enabled',
    type: 'boolean',
    default: true,
  })
  otpLoginEnabled: boolean;

  /**
   * Indicates whether OTP-based registration is enabled.
   */
  @Column({
    name: 'otp_register_enabled',
    type: 'boolean',
    default: true,
  })
  otpRegisterEnabled: boolean;

  /**
   * Indicates whether Google login is enabled.
   */
  @Column({
    name: 'google_login_enabled',
    type: 'boolean',
    default: true,
  })
  googleLoginEnabled: boolean;

  /**
   * Indicates whether Google registration is enabled.
   */
  @Column({
    name: 'google_register_enabled',
    type: 'boolean',
    default: true,
  })
  googleRegisterEnabled: boolean;
}
