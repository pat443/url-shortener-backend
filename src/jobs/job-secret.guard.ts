import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { Request } from 'express';

/**
 * S-18: every POST /internal/jobs/* request must carry the X-Job-Secret header matching JOB_SECRET.
 */
@Injectable()
export class JobSecretGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const provided = request.headers['x-job-secret'];
    const expected = process.env.JOB_SECRET;

    if (typeof provided !== 'string' || typeof expected !== 'string' || expected.length === 0) {
      throw new UnauthorizedException('Manjka ali je napačna glava X-Job-Secret.');
    }

    const providedBuffer = Buffer.from(provided, 'utf8');
    const expectedBuffer = Buffer.from(expected, 'utf8');
    if (providedBuffer.length !== expectedBuffer.length || !timingSafeEqual(providedBuffer, expectedBuffer)) {
      throw new UnauthorizedException('Manjka ali je napačna glava X-Job-Secret.');
    }
    return true;
  }
}
