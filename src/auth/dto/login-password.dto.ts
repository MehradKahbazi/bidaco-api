import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';

/**
 * Credentials for password authentication using exactly one identifier.
 */
export class LoginPasswordDto {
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
  @Length(1, 128, {
    message: 'رمز عبور باید حداقل 1 کاراکتر و حداکثر 128 کاراکتر باشد',
  })
  password: string;
}
