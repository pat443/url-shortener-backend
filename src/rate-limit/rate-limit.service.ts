import { Injectable } from '@nestjs/common';
import { RateLimitException } from '../common/exceptions/rate-limit.exception';
import { RateLimitCounter, RateLimitRepository } from './rate-limit.repository';

export interface ConsumeResult {
  allowed: boolean;
  count: number;
  retryAfterSeconds: number;
}

@Injectable()
export class RateLimitService {
  constructor(private readonly repository: RateLimitRepository) {}

  async consume(key: string, limit: number, windowSeconds: number): Promise<ConsumeResult> {
    const counter = await this.repository.consume(key, windowSeconds);
    const retryAfterSeconds = Math.max(1, Math.ceil((counter.resetAt.getTime() - Date.now()) / 1000));
    return {
      allowed: counter.count <= limit,
      count: counter.count,
      retryAfterSeconds,
    };
  }

  /** Consumes one unit and throws 429 + Retry-After when the limit is exceeded. */
  async assertAllowed(key: string, limit: number, windowSeconds: number, message: string): Promise<void> {
    const result = await this.consume(key, limit, windowSeconds);
    if (!result.allowed) {
      throw new RateLimitException(message, result.retryAfterSeconds);
    }
  }

  async peek(key: string): Promise<RateLimitCounter | null> {
    const counter = await this.repository.find(key);
    if (!counter || counter.resetAt.getTime() <= Date.now()) {
      return null;
    }
    return counter;
  }

  /** Records one failed attempt inside a fixed window without enforcing a limit. */
  async registerFailure(key: string, windowSeconds: number): Promise<RateLimitCounter> {
    return this.repository.consume(key, windowSeconds);
  }

  async clear(key: string): Promise<void> {
    await this.repository.reset(key);
  }

  async cleanupExpired(): Promise<number> {
    return this.repository.deleteExpired();
  }
}
