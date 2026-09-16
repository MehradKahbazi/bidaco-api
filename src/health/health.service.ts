import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

/**
 * Result returned by the health service and translated by the controller.
 */
export interface HealthCheckResult {
  status: 'ok' | 'error';
  database: 'up' | 'down';
}

@Injectable()
/**
 * Performs lightweight application dependency checks.
 */
export class HealthService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Reports overall health based on the database connectivity check.
   */
  async check(): Promise<HealthCheckResult> {
    const database = await this.checkDatabase();

    return {
      status: database === 'up' ? 'ok' : 'error',
      database,
    };
  }

  private async checkDatabase(): Promise<'up' | 'down'> {
    try {
      await this.dataSource.query('SELECT 1');

      return 'up';
    } catch {
      return 'down';
    }
  }
}
