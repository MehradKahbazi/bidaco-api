import { Injectable } from '@nestjs/common';

import * as argon2 from 'argon2';

@Injectable()
export class HashingService {
  async hash(value: string): Promise<string> {
    return await argon2.hash(value);
  }

  async verify(hash: string, value: string): Promise<boolean> {
    return await argon2.verify(hash, value);
  }
}
