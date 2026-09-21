import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString, Matches } from 'class-validator';

import { OtpPurpose } from '../enums/otp-purpose.enum';

/**
 * Input for starting a mobile OTP registration or login flow.
 *
 * @class RequestOtpDto
 */
export class RequestOtpDto {
  /**
   * Mobile number that will receive the OTP.
   *
   * The current application expects Iranian mobile numbers
   * beginning with `09` and containing exactly 11 digits.
   *
   * @example "09123456789"
   */
  @ApiProperty({
    description:
      'Mobile number that will receive the OTP. Must start with 09 and contain exactly 11 digits.',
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
   * Purpose of the OTP request.
   *
   * `REGISTER` is used to authenticate a new user.
   * `LOGIN` is used to authenticate an existing user.
   *
   * @example "LOGIN"
   */
  @ApiProperty({
    description: 'Purpose of the OTP request.',
    enum: OtpPurpose,
    enumName: 'OtpPurpose',
    example: OtpPurpose.LOGIN,
  })
  @IsEnum(OtpPurpose)
  purpose: OtpPurpose;
}
