import { Injectable } from '@nestjs/common';

@Injectable()
/**
 * Provides the minimal root application service.
 */
export class AppService {
  /**
   * Returns the root endpoint message.
   */
  getHello(): string {
    return 'Hello World!';
  }
}
