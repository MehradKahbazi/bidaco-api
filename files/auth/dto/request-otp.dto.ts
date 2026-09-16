import { IsEnum, IsString, Matches } from 'class-validator';
import { OtpPurpose } from '../enums/otp-purpose.enum';

export class RequestOtpDto {
  @IsString()
  @Matches(/^09\d{9}$/, {
    message: 'شماره موبایل باید با 09 شروع شود و شامل 11 رقم باشد',
  })
  mobile: string;

  @IsEnum(OtpPurpose)
  purpose: OtpPurpose;
}
