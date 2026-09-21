import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Credentials for password-based authentication.
 *
 * The user should provide exactly one identifier:
 * either `mobile` or `email`.
 *
 * @class LoginPasswordDto
 */
export class LoginPasswordDto {
  /**
   * User mobile number used as the login identifier.
   *
   * @example "09123456789"
   */
  @ApiPropertyOptional({
    description:
      'Mobile number used as the login identifier. Must start with 09 and contain exactly 11 digits.',
    example: '09123456789',
    pattern: '^09\\d{9}$',
    minLength: 11,
    maxLength: 11,
  })
  @IsOptional()
  @IsString()
  @Matches(/^09\d{9}$/, {
    message: 'شماره موبایل باید با 09 شروع شود و شامل 11 رقم باشد',
  })
  mobile?: string;

  /**
   * User email address used as the login identifier.
   *
   * @example "user@example.com"
   */
  @ApiPropertyOptional({
    description: 'Email address used as the login identifier.',
    example: 'user@example.com',
    format: 'email',
  })
  @IsOptional()
  @IsEmail(
    {},
    {
      message: 'ایمیل باید یک آدرس ایمیل معتبر باشد',
    },
  )
  email?: string;

  /**
   * Password used for authentication.
   *
   * The password must contain between 1 and 128 characters according
   * to the current validation rules.
   *
   * @example "StrongPassword123!"
   */
  @ApiProperty({
    description: 'Account password.',
    example: 'StrongPassword123!',
    minLength: 1,
    maxLength: 128,
    format: 'password',
  })
  @IsString()
  @Length(1, 128, {
    message: 'رمز عبور باید حداقل 1 کاراکتر و حداکثر 128 کاراکتر باشد',
  })
  password: string;
}
