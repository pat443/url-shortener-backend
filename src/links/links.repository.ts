import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DEVICE_TYPES, DeviceType } from '../common/utils/user-agent';
import { Link } from './link.entity';

export interface CreateLinkData {
  code: string;
  ownerId: string;
  targetUrl: string;
  passwordHash: string | null;
  expiresAt: Date | null;
  maxClicks: number | null;
}

export interface StatsDayRow {
  date: string;
  clicks: number;
  uniqueVisitors: number;
}

export interface StatsReferrerRow {
  host: string | null;
  clicks: number;
}

export interface StatsAggregates {
  totalClicks: number;
  uniqueVisitors: number;
  botClicks: number;
  byDay: StatsDayRow[];
  byDevice: Array<{ device: DeviceType; clicks: number }>;
  byReferrer: StatsReferrerRow[];
}

interface SummaryRow {
  totalClicks: number | string;
  uniqueVisitors: number | string;
}

interface BotRow {
  botClicks: number | string;
}

interface RawDayRow {
  date: string;
  clicks: number | string;
  uniqueVisitors: number | string;
}

interface RawDeviceRow {
  device: DeviceType;
  clicks: number | string;
}

interface RawReferrerRow {
  host: string | null;
  clicks: number | string;
}

@Injectable()
export class LinksRepository {
  constructor(@InjectRepository(Link) private readonly repository: Repository<Link>) {}

  async create(data: CreateLinkData): Promise<Link> {
    const link = this.repository.create({
      code: data.code,
      ownerId: data.ownerId,
      targetUrl: data.targetUrl,
      passwordHash: data.passwordHash,
      expiresAt: data.expiresAt,
      maxClicks: data.maxClicks,
      clickCount: 0,
      disabledAt: null,
    });
    return this.repository.save(link);
  }

  findByCode(code: string): Promise<Link | null> {
    return this.repository.findOne({ where: { code } });
  }

  findById(id: string): Promise<Link | null> {
    return this.repository.findOne({ where: { id } });
  }

  findAndCountByOwner(ownerId: string, skip: number, take: number): Promise<[Link[], number]> {
    return this.repository.findAndCount({
      where: { ownerId },
      order: { createdAt: 'DESC', id: 'DESC' },
      skip,
      take,
    });
  }

  save(link: Link): Promise<Link> {
    return this.repository.save(link);
  }

  async delete(link: Link): Promise<void> {
    await this.repository.remove(link);
  }

  /** Admin disable is idempotent: an already disabled link keeps its original disabledAt. */
  async disableLink(id: string): Promise<Link | null> {
    await this.repository
      .createQueryBuilder()
      .update(Link)
      .set({
        disabledAt: () => 'COALESCE("disabledAt", NOW())',
        updatedAt: () => 'NOW()',
      })
      .where('id = :id', { id })
      .execute();
    return this.findById(id);
  }

  /**
   * E4: clicks by day (Europe/Ljubljana), device breakdown and referrer hosts.
   * O1 / ADR-003: BOT clicks are excluded from summary, byDay and byReferrer unless includeBots=true;
   * byDevice always contains MOBILE, DESKTOP and BOT.
   */
  async getStats(linkId: string, from: Date, to: Date, includeBots: boolean): Promise<StatsAggregates> {
    const botFilter = includeBots ? '' : `AND "device" <> 'BOT'`;

    const summaryPromise = this.repository.query(
      `SELECT COUNT(*)::int AS "totalClicks", COUNT(DISTINCT "visitorHash")::int AS "uniqueVisitors"
       FROM "clicks"
       WHERE "linkId" = $1 AND "clickedAt" >= $2::timestamptz AND "clickedAt" <= $3::timestamptz ${botFilter}`,
      [linkId, from, to],
    ) as Promise<SummaryRow[]>;

    const botPromise = this.repository.query(
      `SELECT COUNT(*)::int AS "botClicks"
       FROM "clicks"
       WHERE "linkId" = $1 AND "clickedAt" >= $2::timestamptz AND "clickedAt" <= $3::timestamptz AND "device" = 'BOT'`,
      [linkId, from, to],
    ) as Promise<BotRow[]>;

    const dayPromise = this.repository.query(
      `SELECT to_char("clickedAt" AT TIME ZONE 'Europe/Ljubljana', 'YYYY-MM-DD') AS "date",
              COUNT(*)::int AS "clicks",
              COUNT(DISTINCT "visitorHash")::int AS "uniqueVisitors"
       FROM "clicks"
       WHERE "linkId" = $1 AND "clickedAt" >= $2::timestamptz AND "clickedAt" <= $3::timestamptz ${botFilter}
       GROUP BY 1
       ORDER BY 1 ASC`,
      [linkId, from, to],
    ) as Promise<RawDayRow[]>;

    const devicePromise = this.repository.query(
      `SELECT "device", COUNT(*)::int AS "clicks"
       FROM "clicks"
       WHERE "linkId" = $1 AND "clickedAt" >= $2::timestamptz AND "clickedAt" <= $3::timestamptz
       GROUP BY "device"`,
      [linkId, from, to],
    ) as Promise<RawDeviceRow[]>;

    const referrerPromise = this.repository.query(
      `SELECT "referrerHost" AS "host", COUNT(*)::int AS "clicks"
       FROM "clicks"
       WHERE "linkId" = $1 AND "clickedAt" >= $2::timestamptz AND "clickedAt" <= $3::timestamptz ${botFilter}
       GROUP BY "referrerHost"
       ORDER BY "clicks" DESC, "host" ASC NULLS LAST`,
      [linkId, from, to],
    ) as Promise<RawReferrerRow[]>;

    const [summaryRows, botRows, dayRows, deviceRows, referrerRows] = await Promise.all([
      summaryPromise,
      botPromise,
      dayPromise,
      devicePromise,
      referrerPromise,
    ]);

    const summary = summaryRows[0] ?? { totalClicks: 0, uniqueVisitors: 0 };
    const botClicks = Number(botRows[0]?.botClicks ?? 0);

    const deviceCounts = new Map<DeviceType, number>();
    for (const row of deviceRows) {
      deviceCounts.set(row.device, Number(row.clicks));
    }

    return {
      totalClicks: Number(summary.totalClicks),
      uniqueVisitors: Number(summary.uniqueVisitors),
      botClicks,
      byDay: dayRows.map((row) => ({
        date: row.date,
        clicks: Number(row.clicks),
        uniqueVisitors: Number(row.uniqueVisitors),
      })),
      byDevice: DEVICE_TYPES.map((device) => ({ device, clicks: deviceCounts.get(device) ?? 0 })),
      byReferrer: referrerRows.map((row) => ({ host: row.host, clicks: Number(row.clicks) })),
    };
  }
}
