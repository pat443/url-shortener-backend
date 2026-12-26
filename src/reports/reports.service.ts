import { Injectable, NotFoundException } from '@nestjs/common';
import { getSkipTake } from '../common/dto/page-query.dto';
import { LinksRepository } from '../links/links.repository';
import { LinksService } from '../links/links.service';
import {
  AdminDisableResponseDto,
  AbuseReportCreatedDto,
  AbuseReportResponseDto,
  ResolveReportResponseDto,
} from './dto/report-response.dto';
import { CreateReportDto } from './dto/create-report.dto';
import { ListReportsQueryDto } from './dto/list-reports-query.dto';
import { AbuseReportViewRow, ReportsRepository } from './reports.repository';

function toIso(value: Date | string): string {
  return new Date(value).toISOString();
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly reportsRepository: ReportsRepository,
    private readonly linksRepository: LinksRepository,
    private readonly linksService: LinksService,
  ) {}

  async createReport(code: string, dto: CreateReportDto): Promise<AbuseReportCreatedDto> {
    const link = await this.linksRepository.findByCode(code);
    if (!link) {
      throw new NotFoundException('Povezava ne obstaja.');
    }
    const report = await this.reportsRepository.create({ linkId: link.id, reason: dto.reason });
    return {
      id: report.id,
      status: report.status,
      createdAt: report.createdAt.toISOString(),
    };
  }

  async listReports(query: ListReportsQueryDto): Promise<{ items: AbuseReportResponseDto[]; total: number }> {
    const { skip, take } = getSkipTake(query);
    const { items, total } = await this.reportsRepository.findViews(skip, take, query.status);
    return { items: items.map((row) => this.toView(row)), total };
  }

  async resolveReport(id: string): Promise<ResolveReportResponseDto> {
    const existing = await this.reportsRepository.findById(id);
    if (!existing) {
      throw new NotFoundException('Prijava ne obstaja.');
    }
    const resolved = await this.reportsRepository.resolve(id);
    if (!resolved) {
      throw new NotFoundException('Prijava ne obstaja.');
    }
    return {
      id: resolved.id,
      status: resolved.status,
      updatedAt: resolved.updatedAt.toISOString(),
    };
  }

  async disableLink(linkId: string): Promise<AdminDisableResponseDto> {
    const link = await this.linksService.disableLinkByAdmin(linkId);
    const resolvedReports = await this.reportsRepository.resolveOpenByLinkId(linkId);
    return { link, resolvedReports };
  }

  private toView(row: AbuseReportViewRow): AbuseReportResponseDto {
    return {
      id: row.id,
      linkId: row.linkId,
      linkCode: row.linkCode,
      linkTargetUrl: row.linkTargetUrl,
      linkDisabledAt: row.linkDisabledAt ? toIso(row.linkDisabledAt) : null,
      reason: row.reason,
      status: row.status,
      createdAt: toIso(row.createdAt),
      updatedAt: toIso(row.updatedAt),
    };
  }
}
