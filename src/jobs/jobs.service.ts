import { Injectable } from '@nestjs/common';
import { RateLimitService } from '../rate-limit/rate-limit.service';

export interface CleanupResult {
  deletedExpiredRateLimits: number;
  ranAt: string;
}

@Injectable()
export class JobsService {
  constructor(private readonly rateLimitService: RateLimitService) {}

  /**
   * Idempotent maintenance job (S-18, O2): deletes expired rate-limit windows.
   * Safe to run repeatedly and concurrently without touching active links or click statistics.
   */
  async cleanup(): Promise<CleanupResult> {
    const deletedExpiredRateLimits = await this.rateLimitService.cleanupExpired();
    return {
      deletedExpiredRateLimits,
      ranAt: new Date().toISOString(),
    };
  }
}
