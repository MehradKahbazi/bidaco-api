import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

/**
 * Defines the new password required to enable password authentication.
 */
export class SetPasswordDto {
  /**
   * New account password.
   */
  @ApiProperty({
    description: 'New account password.',
    minLength: 8,
    maxLength: 128,
    format: 'password',
  })
  @IsString()
  @Length(8, 128)
  newPassword: string;
}
