import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';

import { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';

@Injectable()
/**
 * Logs HTTP method, URL, status, and elapsed time for completed requests.
 */
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();

    const startedAt = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          this.logRequest(request, response, startedAt);
        },

        error: () => {
          this.logRequest(request, response, startedAt);
        },
      }),
    );
  }

  private logRequest(
    request: Request,
    response: Response,
    startedAt: number,
  ): void {
    const duration = Date.now() - startedAt;

    this.logger.log(
      `${request.method} ${request.originalUrl} ${response.statusCode} ${duration}ms`,
    );
  }
}
