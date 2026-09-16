import { Injectable } from '@nestjs/common';

import * as argon2 from 'argon2';

@Injectable()
/**
 * Encapsulates one-way password and OTP hashing using Argon2.
 */
export class HashingService {
  /**
   * Hashes a secret before it is persisted or compared later.
   */
  async hash(value: string): Promise<string> {
    return await argon2.hash(value);
  }

  /**
   * Verifies a plain value against a previously generated hash.
   */
  async verify(hash: string, value: string): Promise<boolean> {
    return await argon2.verify(hash, value);
  }
}
