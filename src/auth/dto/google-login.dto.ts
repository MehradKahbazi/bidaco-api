import { IsString, IsNotEmpty } from 'class-validator';

/**
 * Credential submitted for Google identity verification.
 */
export class GoogleLoginDto {
  @IsString()
  @IsNotEmpty()
  credential: string;
}
