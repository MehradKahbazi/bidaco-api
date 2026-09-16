import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';

/**
 * Normalized identity data returned after Google token verification.
 */
export interface GoogleUserPayload {
  providerAccountId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
}

@Injectable()
/**
 * Verifies Google ID tokens and maps verified claims to the auth model.
 *
 * The configured client ID is used as the token audience, and unverified or
 * incomplete Google identities are rejected before reaching the auth service.
 */
export class GoogleAuthProvider {
  private readonly client: OAuth2Client;
  private readonly clientId: string;

  constructor(private readonly configService: ConfigService) {
    this.clientId = this.configService.getOrThrow<string>('google.clientId');

    this.client = new OAuth2Client(this.clientId);
  }

  /**
   * Verifies a Google credential and returns its normalized identity claims.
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
        throw new UnauthorizedException('Invalid Google account');
      }

      return {
        providerAccountId: payload.sub,
        email: payload.email.trim().toLowerCase(),
        firstName: payload.given_name?.trim() || null,
        lastName: payload.family_name?.trim() || null,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new UnauthorizedException('Invalid Google credential');
    }
  }
}
