import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RateLimitModule } from '../rate-limit/rate-limit.module';
import { Link } from './link.entity';
import { LinksController } from './links.controller';
import { LinksRepository } from './links.repository';
import { LinksService } from './links.service';

@Module({
  imports: [TypeOrmModule.forFeature([Link]), RateLimitModule],
  controllers: [LinksController],
  providers: [LinksRepository, LinksService],
  exports: [LinksService, LinksRepository],
})
export class LinksModule {}
