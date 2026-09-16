import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';

import { Public } from '../common/decorators/public.decorator';
import { HealthCheckResult, HealthService } from './health.service';

@Controller('health')
/**
 * Exposes the public service health endpoint.
 */
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  /**
   * Returns a successful health result or maps a failed check to a service
   * unavailable response.
   */
  @Public()
  @Get()
  async check(): Promise<HealthCheckResult> {
    const result = await this.healthService.check();

    if (result.status === 'error') {
      throw new ServiceUnavailableException({
        code: 'SERVICE_UNAVAILABLE',
        message: 'Service is unavailable',
        details: {
          database: result.database,
        },
      });
    }

    return result;
  }
}
