import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

/**
 * Defines the credentials required to change an authenticated user's password.
 */
export class ChangePasswordDto {
  /**
   * Current account password.
   */
  @ApiProperty({
    description: 'Current account password.',
    minLength: 8,
    maxLength: 128,
    format: 'password',
  })
  @IsString()
  @Length(8, 128)
  currentPassword: string;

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
