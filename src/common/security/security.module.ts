import { Global, Module } from '@nestjs/common';
import { HashingService } from './hashing.service';

@Global()
@Module({
  providers: [HashingService],
  exports: [HashingService],
})
/**
 * Provides shared security services to application modules.
 */
export class SecurityModule {}
