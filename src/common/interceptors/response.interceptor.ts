import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

/**
 * Represents an object that already contains the application's
 * standard success property.
 */
interface SuccessResponse {
  /**
   * Indicates whether the operation was successful.
   */
  success: boolean;
}

/**
 * Wraps successful controller responses in the application's common
 * API response envelope.
 *
 * Responses that already contain a `success` property are returned
 * unchanged. This allows endpoints that intentionally provide a
 * custom response envelope to bypass the default wrapper.
 *
 * Errors are not handled by this interceptor. They continue through
 * NestJS exception handling and are formatted by `HttpExceptionFilter`.
 *
 * @class ResponseInterceptor
 */
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  /**
   * Intercepts successful controller responses.
   *
   * @param _context Current NestJS execution context.
   * @param next Handler responsible for producing the controller response.
   * @returns Observable containing the normalized API response.
   */
  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    return next.handle().pipe(
      map((data: unknown) => {
        if (this.isSuccessResponse(data)) {
          return data;
        }

        return {
          success: true,
          data,
          meta: null,
        };
      }),
    );
  }

  /**
   * Determines whether a response already contains the application's
   * success property.
   *
   * @param value Controller response value.
   * @returns `true` when the value is an object containing a `success`
   * property.
   */
  private isSuccessResponse(value: unknown): value is SuccessResponse {
    return typeof value === 'object' && value !== null && 'success' in value;
  }
}
