import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';

/**
 * Data required to create a password-based user account.
 */
export class RegisterPasswordDto {
  @IsOptional()
  @IsString()
  @Matches(/^09\d{9}$/, {
    message: 'شماره موبایل باید با 09 شروع شود و شامل 11 رقم باشد',
  })
  mobile?: string;

  @IsOptional()
  @IsEmail(
    {},
    {
      message: 'ایمیل باید یک آدرس ایمیل معتبر باشد',
    },
  )
  email?: string;

  @IsString()
  @Length(8, 128, {
    message: 'رمز عبور باید حداقل 8 کاراکتر و حداکثر 128 کاراکتر باشد',
  })
  password: string;

  @IsOptional()
  @IsString()
  @Length(1, 100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @Length(1, 100)
  lastName?: string;
}
