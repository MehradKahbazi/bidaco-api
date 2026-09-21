import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Data required to create a password-based user account.
 *
 * At least one of `mobile` or `email` should be provided.
 *
 * @class RegisterPasswordDto
 */
export class RegisterPasswordDto {
  /**
   * User mobile number.
   *
   * The current application expects Iranian mobile numbers
   * beginning with `09` and containing exactly 11 digits.
   *
   * @example "09123456789"
   */
  @ApiPropertyOptional({
    description:
      'User mobile number. Must start with 09 and contain exactly 11 digits.',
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
   * User email address.
   *
   * @example "user@example.com"
   */
  @ApiPropertyOptional({
    description: 'User email address.',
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
   * Password used to authenticate the user.
   *
   * The password must contain between 8 and 128 characters.
   *
   * @example "StrongPassword123!"
   */
  @ApiProperty({
    description: 'Account password.',
    example: 'StrongPassword123!',
    minLength: 8,
    maxLength: 128,
    format: 'password',
  })
  @IsString()
  @Length(8, 128, {
    message: 'رمز عبور باید حداقل 8 کاراکتر و حداکثر 128 کاراکتر باشد',
  })
  password: string;

  /**
   * User first name.
   *
   * @example "Mehrad"
   */
  @ApiPropertyOptional({
    description: 'User first name.',
    example: 'Mehrad',
    minLength: 1,
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  firstName?: string;

  /**
   * User last name.
   *
   * @example "Kahbazi"
   */
  @ApiPropertyOptional({
    description: 'User last name.',
    example: 'Kahbazi',
    minLength: 1,
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  lastName?: string;
}
