import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';

/**
 * Normalized identity data returned after successful Google ID token
 * verification.
 *
 * @interface GoogleUserPayload
 */
export interface GoogleUserPayload {
  /**
   * Stable Google account identifier from the token `sub` claim.
   */
  providerAccountId: string;

  /**
   * Verified and normalized Google email address.
   */
  email: string;

  /**
   * User's normalized first name when provided by Google.
   */
  firstName: string | null;

  /**
   * User's normalized last name when provided by Google.
   */
  lastName: string | null;
}

/**
 * Verifies Google ID tokens and maps verified claims to the application's
 * authentication model.
 *
 * The configured Google client ID is used as the expected token audience.
 * Google token verification also validates the token signature and standard
 * token claims before the identity is accepted by the authentication layer.
 *
 * Only identities with a valid Google subject, email address, and
 * `email_verified` claim are accepted.
 *
 * @class GoogleAuthProvider
 */
@Injectable()
export class GoogleAuthProvider {
  /**
   * Google OAuth client used for ID token verification.
   */
  private readonly client: OAuth2Client;

  /**
   * Google OAuth client ID configured for this application.
   */
  private readonly clientId: string;

  /**
   * Creates the Google authentication provider.
   *
   * @param configService Application configuration service used to load
   * the Google client ID.
   */
  constructor(private readonly configService: ConfigService) {
    this.clientId = this.configService.getOrThrow<string>('google.clientId');

    this.client = new OAuth2Client(this.clientId);
  }

  /**
   * Verifies a Google ID token and extracts the authenticated identity.
   *
   * The supplied credential must:
   *
   * - be a valid Google ID token,
   * - have the configured application client ID as its audience,
   * - contain a valid Google subject identifier,
   * - contain an email address,
   * - have `email_verified` set to `true`.
   *
   * @param credential Google ID token received from the client.
   * @returns Verified and normalized Google identity data.
   *
   * @throws UnauthorizedException When the Google credential is invalid
   * or does not contain the required verified identity claims.
   */
  async verify(credential: string): Promise<GoogleUserPayload> {
    try {
      const ticket = await this.client.verifyIdToken({
        idToken: credential,
        audience: this.clientId,
      });

      const payload = ticket.getPayload();

      if (
        !payload ||
        !payload.sub ||
        !payload.email ||
        payload.email_verified !== true
      ) {
        throw new UnauthorizedException('حساب گوگل معتبر یا تاییدشده نیست');
      }

      const email = payload.email.trim().toLowerCase();

      if (!email) {
        throw new UnauthorizedException('ایمیل حساب گوگل معتبر نیست');
      }

      return {
        providerAccountId: payload.sub,
        email,
        firstName: payload.given_name?.trim() || null,
        lastName: payload.family_name?.trim() || null,
      };
    } catch (error: unknown) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new UnauthorizedException('اعتبارسنجی اطلاعات گوگل انجام نشد');
    }
  }
}
