import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

@Injectable()
/**
 * Runs application operations inside TypeORM-managed transactions.
 */
export class TransactionService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Executes a callback with the transaction's entity manager.
   *
   * TypeORM commits when the callback resolves and rolls back when it rejects.
   */
  async run<T>(callback: (manager: EntityManager) => Promise<T>): Promise<T> {
    return this.dataSource.transaction(async (manager) => {
      return callback(manager);
    });
  }
}
