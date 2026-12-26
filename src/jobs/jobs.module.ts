import { Module } from '@nestjs/common';
import { RateLimitModule } from '../rate-limit/rate-limit.module';
import { JobSecretGuard } from './job-secret.guard';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';

@Module({
  imports: [RateLimitModule],
  controllers: [JobsController],
  providers: [JobsService, JobSecretGuard],
})
export class JobsModule {}
