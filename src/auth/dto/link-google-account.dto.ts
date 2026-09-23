import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

/**
 * Credential submitted when linking a Google account
 * to an already authenticated application account.
 *
 * The Google credential is verified before the provider account
 * is attached to the authenticated user.
 *
 * @class LinkGoogleAccountDto
 */
export class LinkGoogleAccountDto {
  /**
   * Google ID token or credential returned by the Google
   * authentication flow.
   *
   * @example "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..."
   */
  @ApiProperty({
    description: 'Google ID token used to link the Google account.',
    example: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsString()
  @IsNotEmpty()
  credential: string;
}
