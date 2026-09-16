import { Global, Module } from '@nestjs/common';

import { TransactionService } from './transaction.service';

@Global()
@Module({
  providers: [TransactionService],
  exports: [TransactionService],
})
/**
 * Exposes database infrastructure globally, including transaction support.
 */
export class DatabaseModule {}
