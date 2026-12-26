import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { ClicksModule } from './clicks/clicks.module';
import { buildTypeOrmOptions } from './database/data-source';
import { HealthModule } from './health/health.module';
import { JobsModule } from './jobs/jobs.module';
import { LinksModule } from './links/links.module';
import { RateLimitModule } from './rate-limit/rate-limit.module';
import { RedirectModule } from './redirect/redirect.module';
import { ReportsModule } from './reports/reports.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      useFactory: () => buildTypeOrmOptions(),
    }),
    HealthModule,
    RateLimitModule,
    AuthModule,
    LinksModule,
    ClicksModule,
    RedirectModule,
    ReportsModule,
    JobsModule,
  ],
})
export class AppModule {}
