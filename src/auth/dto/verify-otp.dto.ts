import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString, Length, Matches } from 'class-validator';

import { OtpPurpose } from '../enums/otp-purpose.enum';

/**
 * Input for consuming a six-digit mobile OTP.
 *
 * @class VerifyOtpDto
 */
export class VerifyOtpDto {
  /**
   * Mobile number associated with the OTP request.
   *
   * @example "09123456789"
   */
  @ApiProperty({
    description:
      'Mobile number associated with the OTP. Must start with 09 and contain exactly 11 digits.',
    example: '09123456789',
    pattern: '^09\\d{9}$',
    minLength: 11,
    maxLength: 11,
  })
  @IsString()
  @Matches(/^09\d{9}$/, {
    message: 'شماره موبایل باید با 09 شروع شود و شامل 11 رقم باشد',
  })
  mobile: string;

  /**
   * Six-digit OTP code.
   *
   * @example "123456"
   */
  @ApiProperty({
    description: 'Six-digit one-time password.',
    example: '123456',
    pattern: '^\\d{6}$',
    minLength: 6,
    maxLength: 6,
  })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/, {
    message: 'کد تایید باید شامل 6 رقم باشد',
  })
  code: string;

  /**
   * Purpose of the OTP being verified.
   *
   * Must match the purpose used when the OTP was requested.
   *
   * @example "LOGIN"
   */
  @ApiProperty({
    description:
      'Purpose of the OTP. Must match the purpose used when requesting the OTP.',
    enum: OtpPurpose,
    enumName: 'OtpPurpose',
    example: OtpPurpose.LOGIN,
  })
  @IsEnum(OtpPurpose)
  purpose: OtpPurpose;
}
