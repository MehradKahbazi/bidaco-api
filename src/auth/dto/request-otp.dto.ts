import { IsEnum, IsString, Matches } from 'class-validator';
import { OtpPurpose } from '../enums/otp-purpose.enum';

/**
 * Input for starting a mobile OTP registration or login flow.
 */
export class RequestOtpDto {
  @IsString()
  @Matches(/^09\d{9}$/, {
    message: 'شماره موبایل باید با 09 شروع شود و شامل 11 رقم باشد',
  })
  mobile: string;

  @IsEnum(OtpPurpose)
  purpose: OtpPurpose;
}
