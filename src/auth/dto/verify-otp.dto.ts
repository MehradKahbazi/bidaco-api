import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';

/**
 * Input for verifying a mobile OTP.
 *
 * The OTP purpose is resolved server-side from the latest active OTP request.
 *
 * @class VerifyOtpDto
 */
export class VerifyOtpDto {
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

  @ApiProperty({
    description: 'Six-digit one-time password.',
    example: '483217',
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
}
