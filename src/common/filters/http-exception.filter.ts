import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Request, Response } from 'express';

/**
 * Represents one validation error returned to the client.
 */
interface ValidationErrorDetail {
  /**
   * Request field associated with the validation failure.
   */
  field?: string;

  /**
   * Human-readable validation message.
   */
  message: string;
}

/**
 * Represents the structured response returned by NestJS HTTP exceptions.
 */
interface ExceptionResponse {
  /**
   * Optional application-specific error code.
   */
  code?: unknown;

  /**
   * Exception message or validation message collection.
   */
  message?: unknown;

  /**
   * Optional NestJS exception name.
   */
  error?: unknown;
}

/**
 * Represents the stable API error envelope.
 */
interface ErrorResponseBody {
  /**
   * Indicates that the request was not successful.
   */
  success: false;

  /**
   * Application error information.
   */
  error: {
    /**
     * Stable machine-readable error code.
     */
    code: string;

    /**
     * Human-readable Persian error message.
     */
    message: string;

    /**
     * Optional structured validation details.
     */
    details?: ValidationErrorDetail[];
  };

  /**
   * Request metadata used for troubleshooting and log correlation.
   */
  meta: {
    /**
     * Unique identifier associated with the request.
     */
    requestId: string;
  };
}

/**
 * Default machine-readable error codes mapped to HTTP status codes.
 */
const ERROR_CODE_BY_STATUS: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'UNPROCESSABLE_ENTITY',
  [HttpStatus.TOO_MANY_REQUESTS]: 'TOO_MANY_REQUESTS',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'INTERNAL_SERVER_ERROR',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'SERVICE_UNAVAILABLE',
};

/**
 * Converts thrown exceptions into the application's stable error envelope.
 *
 * The filter:
 *
 * - preserves a valid incoming request ID,
 * - generates a request ID when none is supplied,
 * - exposes safe HTTP exception messages,
 * - normalizes validation errors,
 * - avoids exposing internal exception details for unexpected failures.
 *
 * All user-facing error messages are returned in Persian.
 *
 * @class HttpExceptionFilter
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  /**
   * Converts an exception into the application's standard HTTP error response.
   *
   * @param exception Exception thrown during request processing.
   * @param host NestJS request execution context.
   */
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();

    const response = ctx.getResponse<Response>();

    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const requestId = this.resolveRequestId(request);

    response.setHeader('x-request-id', requestId);

    const errorResponse = this.buildErrorResponse(exception, status, requestId);

    response.status(status).json(errorResponse);
  }

  /**
   * Builds the stable API error envelope.
   *
   * @param exception Exception thrown by the application.
   * @param status HTTP status associated with the exception.
   * @param requestId Request correlation identifier.
   * @returns Normalized API error response.
   */
  private buildErrorResponse(
    exception: unknown,
    status: HttpStatus,
    requestId: string,
  ): ErrorResponseBody {
    const defaultCode = ERROR_CODE_BY_STATUS[status] ?? 'INTERNAL_SERVER_ERROR';

    const defaultMessage = this.getDefaultMessage(status);

    let code = defaultCode;
    let message = defaultMessage;
    let details: ValidationErrorDetail[] | undefined;

    if (exception instanceof HttpException) {
      const rawResponse = exception.getResponse();

      if (typeof rawResponse === 'string') {
        message = rawResponse;
      } else if (this.isExceptionResponse(rawResponse)) {
        if (typeof rawResponse.code === 'string') {
          code = rawResponse.code;
        }

        const rawMessage = rawResponse.message;

        if (Array.isArray(rawMessage)) {
          code = 'VALIDATION_ERROR';
          message = 'اطلاعات واردشده معتبر نیست';

          details = this.normalizeValidationMessages(rawMessage);
        } else if (typeof rawMessage === 'string') {
          message = rawMessage;
        }
      }
    }

    return {
      success: false,
      error: {
        code,
        message,
        ...(details?.length ? { details } : {}),
      },
      meta: {
        requestId,
      },
    };
  }

  /**
   * Resolves the request correlation ID.
   *
   * Client-provided IDs are accepted when they are non-empty strings.
   * Otherwise a cryptographically secure UUID is generated.
   *
   * @param request Express request.
   * @returns Request correlation identifier.
   */
  private resolveRequestId(request: Request): string {
    const headerRequestId = request.headers['x-request-id'];

    if (
      typeof headerRequestId === 'string' &&
      headerRequestId.trim().length > 0
    ) {
      return headerRequestId.trim();
    }

    return randomUUID();
  }

  /**
   * Converts NestJS validation messages into the application's
   * structured validation detail format.
   *
   * Because the standard ValidationPipe currently provides validation
   * messages as strings, the field name is not available at this layer.
   *
   * @param messages Validation messages returned by the exception.
   * @returns Normalized validation details.
   */
  private normalizeValidationMessages(
    messages: unknown[],
  ): ValidationErrorDetail[] {
    return messages.map((message): ValidationErrorDetail => ({
      message:
        typeof message === 'string' ? message : 'اطلاعات واردشده معتبر نیست',
    }));
  }

  /**
   * Determines whether an unknown exception response has the expected
   * object structure.
   *
   * @param value Potential NestJS exception response.
   * @returns `true` when the value can safely be treated as an
   * ExceptionResponse.
   */
  private isExceptionResponse(value: unknown): value is ExceptionResponse {
    return typeof value === 'object' && value !== null;
  }

  /**
   * Returns a safe Persian fallback message for an HTTP status.
   *
   * @param status HTTP status code.
   * @returns User-facing Persian error message.
   */
  private getDefaultMessage(status: HttpStatus): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'درخواست نامعتبر است';

      case HttpStatus.UNAUTHORIZED:
        return 'احراز هویت انجام نشد';

      case HttpStatus.FORBIDDEN:
        return 'دسترسی کافی برای انجام این عملیات را ندارید';

      case HttpStatus.NOT_FOUND:
        return 'منبع موردنظر پیدا نشد';

      case HttpStatus.CONFLICT:
        return 'درخواست با وضعیت فعلی اطلاعات سازگار نیست';

      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'اطلاعات واردشده قابل پردازش نیست';

      case HttpStatus.TOO_MANY_REQUESTS:
        return 'تعداد درخواست‌ها بیش از حد مجاز است';

      case HttpStatus.SERVICE_UNAVAILABLE:
        return 'سرویس موردنظر در حال حاضر در دسترس نیست';

      case HttpStatus.INTERNAL_SERVER_ERROR:
      default:
        return 'خطای داخلی سرور رخ داده است';
    }
  }
}
