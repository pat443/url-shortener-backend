import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { RateLimitException } from '../exceptions/rate-limit.exception';

interface ErrorResponseBody {
  statusCode: number;
  error: string;
  message: string[];
  path: string;
  timestamp: string;
}

/**
 * Global exception filter enforcing the unified API error shape (S-10):
 * { statusCode, error, message: string[], path, timestamp }.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { statusCode, error, message } = this.normalizeException(exception);

    if (exception instanceof RateLimitException) {
      response.setHeader('Retry-After', String(exception.retryAfterSeconds));
    }

    if (statusCode >= 500) {
      this.logger.error(
        `Unhandled error on ${request.method} ${request.url}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    const body: ErrorResponseBody = {
      statusCode,
      error,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    };

    response.status(statusCode).json(body);
  }

  private getErrorLabel(statusCode: number): string {
    const raw: unknown = HttpStatus[statusCode];
    if (typeof raw !== 'string') {
      return 'Error';
    }
    return raw
      .toLowerCase()
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  private normalizeException(exception: unknown): {
    statusCode: number;
    error: string;
    message: string[];
  } {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const rawResponse = exception.getResponse();

      if (typeof rawResponse === 'string') {
        return {
          statusCode,
          error: this.getErrorLabel(statusCode),
          message: [rawResponse],
        };
      }

      if (typeof rawResponse === 'object' && rawResponse !== null) {
        const record = rawResponse as Record<string, unknown>;
        const rawMessage = record['message'];
        const messageList = Array.isArray(rawMessage)
          ? rawMessage.map((item) => String(item))
          : typeof rawMessage === 'string'
            ? [rawMessage]
            : [exception.message];

        const errorLabel =
          typeof record['error'] === 'string'
            ? record['error']
            : this.getErrorLabel(statusCode);

        return {
          statusCode,
          error: errorLabel,
          message: messageList,
        };
      }
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: ['Prišlo je do nepričakovane napake na strežniku.'],
    };
  }
}
