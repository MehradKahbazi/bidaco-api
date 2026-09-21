import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

/**
 * Credential submitted for Google authentication.
 *
 * The credential is verified by the authentication service
 * before the user is authenticated or registered.
 *
 * @class GoogleLoginDto
 */
export class GoogleLoginDto {
  /**
   * Google authentication credential.
   *
   * This value is normally an ID token or credential returned
   * by the Google authentication flow.
   *
   * @example "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..."
   */
  @ApiProperty({
    description: 'Google authentication credential.',
    example: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsString()
  @IsNotEmpty()
  credential: string;
}
