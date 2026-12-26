import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * 429 Too Many Requests carrying the number of seconds for the Retry-After header (R5, R7, S-22).
 */
export class RateLimitException extends HttpException {
  readonly retryAfterSeconds: number;

  constructor(message: string, retryAfterSeconds: number) {
    super(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        error: 'Too Many Requests',
        message: [message],
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
    this.retryAfterSeconds = Math.max(1, Math.ceil(retryAfterSeconds));
  }
}
