import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RateLimit } from './rate-limit.entity';
import { RateLimitRepository } from './rate-limit.repository';
import { RateLimitService } from './rate-limit.service';

@Module({
  imports: [TypeOrmModule.forFeature([RateLimit])],
  providers: [RateLimitRepository, RateLimitService],
  exports: [RateLimitService, RateLimitRepository],
})
export class RateLimitModule {}
