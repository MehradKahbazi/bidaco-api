import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';

/**
 * Defines the data required to create a new STAFF user.
 *
 * @remarks
 * This DTO is intended for administrative user creation.
 * Only users with the ADMIN role should be allowed to
 * access the corresponding endpoint.
 *
 * At least one of `mobile` or `email` must be provided.
 * The new user is created with the STAFF role by the backend.
 *
 * @see UserRole
 */
export class CreateStaffDto {
  /**
   * The mobile phone number of the new staff member.
   *
   * @remarks
   * The mobile number must start with `09` and contain
   * exactly 11 digits.
   *
   * This field is optional when an email address is provided.
   *
   * @example 09123456789
   */
  @IsOptional()
  @IsString()
  @Matches(/^09\d{9}$/, {
    message: 'شماره موبایل باید با 09 شروع شود و شامل 11 رقم باشد',
  })
  mobile?: string;

  /**
   * The email address of the new staff member.
   *
   * @remarks
   * This field is optional when a mobile number is provided.
   * The value must be a valid email address.
   *
   * @example staff@example.com
   */
  @IsOptional()
  @IsEmail()
  email?: string;

  /**
   * The initial password assigned to the staff member.
   *
   * @remarks
   * The password must contain between 8 and 128 characters.
   * The backend is responsible for securely hashing the password
   * before storing it.
   *
   * @example StaffPassword123
   */
  @IsString()
  @Length(8, 128)
  password: string;

  /**
   * The first name of the new staff member.
   *
   * @remarks
   * This field is optional and, when provided, must contain
   * between 1 and 100 characters.
   *
   * @example John
   */
  @IsOptional()
  @IsString()
  @Length(1, 100)
  firstName?: string;

  /**
   * The last name of the new staff member.
   *
   * @remarks
   * This field is optional and, when provided, must contain
   * between 1 and 100 characters.
   *
   * @example Doe
   */
  @IsOptional()
  @IsString()
  @Length(1, 100)
  lastName?: string;
}
