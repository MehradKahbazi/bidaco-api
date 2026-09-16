import { IsEnum, IsString, Length, Matches } from 'class-validator';

import { OtpPurpose } from '../enums/otp-purpose.enum';

/**
 * Input for consuming a six-digit mobile OTP.
 */
export class VerifyOtpDto {
  @IsString()
  @Matches(/^09\d{9}$/, {
    message: 'شماره موبایل باید با 09 شروع شود و شامل 11 رقم باشد',
  })
  mobile: string;

  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/, {
    message: 'کد تایید باید شامل 6 رقم باشد',
  })
  code: string;

  @IsEnum(OtpPurpose)
  purpose: OtpPurpose;
}
