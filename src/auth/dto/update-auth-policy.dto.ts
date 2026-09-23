import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

/**
 * Administrative input for updating authentication policies.
 *
 * Only supplied fields are changed. Omitted fields keep their current
 * values.
 *
 * @class UpdateAuthPolicyDto
 */
export class UpdateAuthPolicyDto {
  @ApiPropertyOptional({
    description: 'Enable or disable password-based login.',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  passwordLoginEnabled?: boolean;

  @ApiPropertyOptional({
    description: 'Enable or disable password-based registration.',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  passwordRegisterEnabled?: boolean;

  @ApiPropertyOptional({
    description: 'Enable or disable mobile OTP login.',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  otpLoginEnabled?: boolean;

  @ApiPropertyOptional({
    description: 'Enable or disable mobile OTP registration.',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  otpRegisterEnabled?: boolean;

  @ApiPropertyOptional({
    description: 'Enable or disable Google login.',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  googleLoginEnabled?: boolean;

  @ApiPropertyOptional({
    description: 'Enable or disable Google registration.',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  googleRegisterEnabled?: boolean;
}
