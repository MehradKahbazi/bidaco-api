import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Request, Response } from 'express';

// interface ExceptionResponse {
//   message?: string | string[];
//   error?: string;
// }

const ERROR_CODE_BY_STATUS: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'UNPROCESSABLE_ENTITY',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'INTERNAL_SERVER_ERROR',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'SERVICE_UNAVAILABLE',
};

@Catch()
/**
 * Converts thrown exceptions into the API's stable error envelope.
 *
 * Preserves a supplied request ID when present and creates one for requests
 * that do not provide it, allowing failures to be correlated with logs.
 */
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();

    const response = ctx.getResponse<Response>();

    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    let exceptionResponse: string | Record<string, unknown> | null = null;

    if (exception instanceof HttpException) {
      const rawResponse = exception.getResponse();

      if (typeof rawResponse === 'string') {
        exceptionResponse = rawResponse;
      } else if (rawResponse !== null && typeof rawResponse === 'object') {
        exceptionResponse = rawResponse as Record<string, unknown>;
      }
    }

    let message = 'Internal server error';
    let code = ERROR_CODE_BY_STATUS[status] ?? 'INTERNAL_SERVER_ERROR';

    let details:
      | Array<{
          field?: string;
          message: string;
        }>
      | undefined;

    if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
    } else if (exceptionResponse) {
      const rawCode = exceptionResponse.code;

      if (typeof rawCode === 'string') {
        code = rawCode;
      }

      const rawMessage = exceptionResponse.message;

      if (Array.isArray(rawMessage)) {
        message = 'Validation failed';
        code = 'VALIDATION_ERROR';

        details = rawMessage.map((item) => ({
          message: typeof item === 'string' ? item : String(item),
        }));
      } else if (typeof rawMessage === 'string') {
        message = rawMessage;
      }
    }

    const headerRequestId = request.headers['x-request-id'];

    const requestId =
      typeof headerRequestId === 'string' && headerRequestId.length > 0
        ? headerRequestId
        : randomUUID();

    response.setHeader('x-request-id', requestId);

    response.status(status).json({
      success: false,
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
      meta: {
        requestId,
      },
    });
  }
}
