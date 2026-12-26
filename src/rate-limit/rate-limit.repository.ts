import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RateLimit } from './rate-limit.entity';

export interface RateLimitCounter {
  count: number;
  resetAt: Date;
}

interface RawCounterRow {
  count: number | string;
  resetAt: Date | string;
}

/**
 * Atomic fixed-window counter in PostgreSQL (ADR-004).
 * A window is anchored at its first request and lasts windowSeconds.
 */
@Injectable()
export class RateLimitRepository {
  constructor(@InjectRepository(RateLimit) private readonly repository: Repository<RateLimit>) {}

  async consume(key: string, windowSeconds: number): Promise<RateLimitCounter> {
    const rows: RawCounterRow[] = await this.repository.query(
      `INSERT INTO "rate_limits" ("key", "count", "resetAt")
       VALUES ($1, 1, now() + make_interval(secs => $2))
       ON CONFLICT ("key") DO UPDATE SET
         "count" = CASE WHEN "rate_limits"."resetAt" <= now() THEN 1 ELSE "rate_limits"."count" + 1 END,
         "resetAt" = CASE WHEN "rate_limits"."resetAt" <= now() THEN EXCLUDED."resetAt" ELSE "rate_limits"."resetAt" END
       RETURNING "count", "resetAt"`,
      [key, windowSeconds],
    );
    const row = rows[0];
    return { count: Number(row.count), resetAt: new Date(row.resetAt) };
  }

  async find(key: string): Promise<RateLimitCounter | null> {
    const row = await this.repository.findOne({ where: { key } });
    if (!row) {
      return null;
    }
    return { count: Number(row.count), resetAt: new Date(row.resetAt) };
  }

  async reset(key: string): Promise<void> {
    await this.repository.delete({ key });
  }

  async deleteExpired(): Promise<number> {
    const result = await this.repository
      .createQueryBuilder()
      .delete()
      .from(RateLimit)
      .where('"resetAt" <= now()')
      .execute();
    return result.affected ?? 0;
  }
}
