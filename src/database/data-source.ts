import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { User } from '../users/user.entity';
import { InitUsers1700000000000 } from './migrations/1700000000000-InitUsers';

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
    entities: [User],
    migrations: [InitUsers1700000000000],
    synchronize: false,
    logging: false,
  };
}

export const AppDataSource = new DataSource(buildTypeOrmOptions());
