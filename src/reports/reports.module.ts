import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LinksModule } from '../links/links.module';
import { AbuseReport } from './abuse-report.entity';
import { AdminController } from './admin.controller';
import { PublicReportsController } from './public-reports.controller';
import { ReportsRepository } from './reports.repository';
import { ReportsService } from './reports.service';

@Module({
  imports: [TypeOrmModule.forFeature([AbuseReport]), LinksModule],
  controllers: [PublicReportsController, AdminController],
  providers: [ReportsRepository, ReportsService],
})
export class ReportsModule {}
