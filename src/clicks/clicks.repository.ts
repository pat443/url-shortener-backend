import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { DeviceType } from '../common/utils/user-agent';

export interface ClickData {
  clickedAt: Date;
  referrerHost: string | null;
  device: DeviceType;
  visitorHash: string;
}

interface UpdatedLinkRow {
  targetUrl: string;
}

/** TypeORM returns [rows, affectedCount] for raw UPDATE ... RETURNING statements. */
type UpdateReturningResult = [UpdatedLinkRow[], number];

/**
 * R4 / K2: the click limit check and increment happen in one conditional UPDATE inside a transaction.
 * If no row satisfies "clickCount < maxClicks" (or the link is disabled/expired), nothing is recorded.
 */
@Injectable()
export class ClicksRepository {
  constructor(private readonly dataSource: DataSource) {}

  async consumeClick(linkId: string, click: ClickData): Promise<{ targetUrl: string } | null> {
    return this.dataSource.transaction(async (manager) => {
      const [updatedRows] = (await manager.query(
        `UPDATE "links"
         SET "clickCount" = "clickCount" + 1,
             "updatedAt" = NOW()
         WHERE "id" = $1
           AND "disabledAt" IS NULL
           AND ("expiresAt" IS NULL OR "expiresAt" > NOW())
           AND ("maxClicks" IS NULL OR "clickCount" < "maxClicks")
         RETURNING "targetUrl"`,
        [linkId],
      )) as UpdateReturningResult;

      if (updatedRows.length === 0) {
        return null;
      }

      await manager.query(
        `INSERT INTO "clicks" ("linkId", "clickedAt", "referrerHost", "device", "visitorHash")
         VALUES ($1, $2, $3, $4, $5)`,
        [linkId, click.clickedAt, click.referrerHost, click.device, click.visitorHash],
      );

      return { targetUrl: updatedRows[0].targetUrl };
    });
  }
}
