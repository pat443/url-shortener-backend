import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AbuseReport, AbuseReportStatus } from './abuse-report.entity';

export interface AbuseReportViewRow {
  id: string;
  linkId: string;
  linkCode: string;
  linkTargetUrl: string;
  linkDisabledAt: Date | string | null;
  reason: string;
  status: AbuseReportStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
}

interface RawCountRow {
  total: number | string;
}

@Injectable()
export class ReportsRepository {
  constructor(@InjectRepository(AbuseReport) private readonly repository: Repository<AbuseReport>) {}

  async create(data: { linkId: string; reason: string }): Promise<AbuseReport> {
    const report = this.repository.create({
      linkId: data.linkId,
      reason: data.reason,
      status: AbuseReportStatus.OPEN,
    });
    return this.repository.save(report);
  }

  findById(id: string): Promise<AbuseReport | null> {
    return this.repository.findOne({ where: { id } });
  }

  async resolve(id: string): Promise<AbuseReport | null> {
    await this.repository
      .createQueryBuilder()
      .update(AbuseReport)
      .set({ status: AbuseReportStatus.RESOLVED, updatedAt: () => 'NOW()' })
      .where('id = :id', { id })
      .execute();
    return this.findById(id);
  }

  async resolveOpenByLinkId(linkId: string): Promise<number> {
    const result = await this.repository
      .createQueryBuilder()
      .update(AbuseReport)
      .set({ status: AbuseReportStatus.RESOLVED, updatedAt: () => 'NOW()' })
      .where('"linkId" = :linkId', { linkId })
      .andWhere('status = :status', { status: AbuseReportStatus.OPEN })
      .execute();
    return result.affected ?? 0;
  }

  async findViews(
    skip: number,
    take: number,
    status?: AbuseReportStatus,
  ): Promise<{ items: AbuseReportViewRow[]; total: number }> {
    const statusParam = status ?? null;
    const items = (await this.repository.query(
      `SELECT r."id" AS "id",
              r."linkId" AS "linkId",
              l."code" AS "linkCode",
              l."targetUrl" AS "linkTargetUrl",
              l."disabledAt" AS "linkDisabledAt",
              r."reason" AS "reason",
              r."status" AS "status",
              r."createdAt" AS "createdAt",
              r."updatedAt" AS "updatedAt"
       FROM "abuse_reports" r
       INNER JOIN "links" l ON l."id" = r."linkId"
       WHERE ($1::text IS NULL OR r."status" = $1)
       ORDER BY r."createdAt" DESC, r."id" DESC
       LIMIT $2 OFFSET $3`,
      [statusParam, take, skip],
    )) as AbuseReportViewRow[];

    const countRows = (await this.repository.query(
      `SELECT COUNT(*)::int AS "total"
       FROM "abuse_reports" r
       WHERE ($1::text IS NULL OR r."status" = $1)`,
      [statusParam],
    )) as RawCountRow[];

    return { items, total: Number(countRows[0]?.total ?? 0) };
  }
}
