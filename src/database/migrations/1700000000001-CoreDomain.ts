import { MigrationInterface, QueryRunner } from 'typeorm';

export class CoreDomain1700000000001 implements MigrationInterface {
  name = 'CoreDomain1700000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "links" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "code" character varying(64) NOT NULL,
        "ownerId" uuid NOT NULL,
        "targetUrl" text NOT NULL,
        "passwordHash" character varying(255),
        "expiresAt" TIMESTAMPTZ,
        "maxClicks" integer,
        "clickCount" integer NOT NULL DEFAULT 0,
        "disabledAt" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_links_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_links_code" UNIQUE ("code"),
        CONSTRAINT "FK_links_owner" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_links_ownerId" ON "links" ("ownerId")`);

    await queryRunner.query(`
      CREATE TABLE "clicks" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "linkId" uuid NOT NULL,
        "clickedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "referrerHost" character varying(255),
        "device" character varying(16) NOT NULL,
        "visitorHash" character varying(64) NOT NULL,
        CONSTRAINT "PK_clicks_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_clicks_link" FOREIGN KEY ("linkId") REFERENCES "links"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_clicks_device" CHECK ("device" IN ('MOBILE', 'DESKTOP', 'BOT'))
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_clicks_linkId_clickedAt" ON "clicks" ("linkId", "clickedAt")`);

    await queryRunner.query(`
      CREATE TABLE "abuse_reports" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "linkId" uuid NOT NULL,
        "reason" text NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'OPEN',
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_abuse_reports_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_abuse_reports_link" FOREIGN KEY ("linkId") REFERENCES "links"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_abuse_reports_status" CHECK ("status" IN ('OPEN', 'RESOLVED'))
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_abuse_reports_linkId" ON "abuse_reports" ("linkId")`);
    await queryRunner.query(`CREATE INDEX "IDX_abuse_reports_status" ON "abuse_reports" ("status")`);

    await queryRunner.query(`
      CREATE TABLE "rate_limits" (
        "key" character varying(255) NOT NULL,
        "count" integer NOT NULL,
        "resetAt" TIMESTAMPTZ NOT NULL,
        CONSTRAINT "PK_rate_limits_key" PRIMARY KEY ("key")
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_rate_limits_resetAt" ON "rate_limits" ("resetAt")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "rate_limits"`);
    await queryRunner.query(`DROP TABLE "abuse_reports"`);
    await queryRunner.query(`DROP TABLE "clicks"`);
    await queryRunner.query(`DROP TABLE "links"`);
  }
}
