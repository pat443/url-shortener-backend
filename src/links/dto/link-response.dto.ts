import { ApiProperty } from '@nestjs/swagger';
import { DeviceType } from '../../common/utils/user-agent';
import { Link } from '../link.entity';

export type LinkStatus = 'ACTIVE' | 'EXPIRED' | 'EXHAUSTED' | 'DISABLED';

export class LinkResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Ab3xYz9' })
  code!: string;

  @ApiProperty({ example: 'https://example.com/dolg-clanek' })
  targetUrl!: string;

  @ApiProperty({ format: 'uuid' })
  ownerId!: string;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  expiresAt!: string | null;

  @ApiProperty({ nullable: true, type: Number, example: 100 })
  maxClicks!: number | null;

  @ApiProperty({ example: 14 })
  clickCount!: number;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  disabledAt!: string | null;

  @ApiProperty({ description: 'Ali ima povezava geslo (geslo samo se nikoli ne vrne).' })
  hasPassword!: boolean;

  @ApiProperty({ enum: ['ACTIVE', 'EXPIRED', 'EXHAUSTED', 'DISABLED'] })
  status!: LinkStatus;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export function computeLinkStatus(link: Link, now: Date = new Date()): LinkStatus {
  if (link.disabledAt !== null) {
    return 'DISABLED';
  }
  if (link.expiresAt !== null && link.expiresAt.getTime() <= now.getTime()) {
    return 'EXPIRED';
  }
  if (link.maxClicks !== null && link.clickCount >= link.maxClicks) {
    return 'EXHAUSTED';
  }
  return 'ACTIVE';
}

export function toLinkResponse(link: Link, now: Date = new Date()): LinkResponseDto {
  return {
    id: link.id,
    code: link.code,
    targetUrl: link.targetUrl,
    ownerId: link.ownerId,
    expiresAt: link.expiresAt ? link.expiresAt.toISOString() : null,
    maxClicks: link.maxClicks,
    clickCount: link.clickCount,
    disabledAt: link.disabledAt ? link.disabledAt.toISOString() : null,
    hasPassword: link.passwordHash !== null,
    status: computeLinkStatus(link, now),
    createdAt: link.createdAt.toISOString(),
    updatedAt: link.updatedAt.toISOString(),
  };
}

export class StatsDayDto {
  @ApiProperty({ example: '2026-12-26', description: 'Dan v časovnem pasu Europe/Ljubljana.' })
  date!: string;

  @ApiProperty({ example: 12 })
  clicks!: number;

  @ApiProperty({ example: 8 })
  uniqueVisitors!: number;
}

export class StatsDeviceDto {
  @ApiProperty({ enum: ['MOBILE', 'DESKTOP', 'BOT'] })
  device!: DeviceType;

  @ApiProperty({ example: 89 })
  clicks!: number;
}

export class StatsReferrerDto {
  @ApiProperty({ nullable: true, type: String, example: 'google.com', description: 'null pomeni neposreden obisk.' })
  host!: string | null;

  @ApiProperty({ example: 41 })
  clicks!: number;
}

export class LinkStatsResponseDto {
  @ApiProperty({ format: 'uuid' })
  linkId!: string;

  @ApiProperty({ format: 'date-time' })
  from!: string;

  @ApiProperty({ format: 'date-time' })
  to!: string;

  @ApiProperty()
  includeBots!: boolean;

  @ApiProperty({ example: 123 })
  totalClicks!: number;

  @ApiProperty({ example: 98 })
  uniqueVisitors!: number;

  @ApiProperty({ example: 19, description: 'Število klikov botov v obdobju (vedno izračunano).' })
  botClicks!: number;

  @ApiProperty({ type: [StatsDayDto] })
  byDay!: StatsDayDto[];

  @ApiProperty({ type: [StatsDeviceDto], description: 'Vedno vse tri naprave, ne glede na includeBots (ADR-003).' })
  byDevice!: StatsDeviceDto[];

  @ApiProperty({ type: [StatsReferrerDto] })
  byReferrer!: StatsReferrerDto[];
}
