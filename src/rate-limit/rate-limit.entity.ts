import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Durable fixed-window rate limit counter stored in PostgreSQL (ADR-004, O2).
 */
@Entity({ name: 'rate_limits' })
export class RateLimit {
  @PrimaryColumn({ type: 'varchar', length: 255 })
  key!: string;

  @Column({ type: 'int' })
  count!: number;

  @Column({ type: 'timestamptz' })
  resetAt!: Date;
}
