import 'dotenv/config';
import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { AbuseReport } from '../reports/abuse-report.entity';
import { Click } from '../clicks/click.entity';
import { Link } from '../links/link.entity';
import { RateLimit } from '../rate-limit/rate-limit.entity';
import { User } from '../users/user.entity';
import { InitUsers1700000000000 } from './migrations/1700000000000-InitUsers';
import { CoreDomain1700000000001 } from './migrations/1700000000001-CoreDomain';

function shouldUseSsl(databaseUrl: string): boolean {
  if (process.env.DATABASE_SSL === 'true') {
    return true;
  }
  if (process.env.DATABASE_SSL === 'false') {
    return false;
  }
  return databaseUrl.includes('neon.tech') || process.env.NODE_ENV === 'production';
}

export function buildTypeOrmOptions(): DataSourceOptions {
  const databaseUrl =
    process.env.DATABASE_URL ??
    'postgresql://postgres:postgres@localhost:5432/url_shortener';

  return {
    type: 'postgres',
    url: databaseUrl,
    ssl: shouldUseSsl(databaseUrl) ? { rejectUnauthorized: false } : false,
    entities: [User, Link, Click, AbuseReport, RateLimit],
    migrations: [InitUsers1700000000000, CoreDomain1700000000001],
    synchronize: false,
    logging: false,
  };
}

export const AppDataSource = new DataSource(buildTypeOrmOptions());
