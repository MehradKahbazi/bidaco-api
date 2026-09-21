import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';

/**
 * Input for starting a mobile OTP authentication flow.
 *
 * The authentication purpose is determined automatically by the backend
 * based on whether a user already exists for the supplied mobile number.
 *
 * @class RequestOtpDto
 */
export class RequestOtpDto {
  @ApiProperty({
    description:
      'Mobile number used for OTP authentication. The backend determines whether the request is for registration or login.',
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
}
