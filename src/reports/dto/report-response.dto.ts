import { ApiProperty } from '@nestjs/swagger';
import { LinkResponseDto } from '../../links/dto/link-response.dto';
import { AbuseReportStatus } from '../abuse-report.entity';

export class AbuseReportCreatedDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: AbuseReportStatus })
  status!: AbuseReportStatus;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class AbuseReportResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  linkId!: string;

  @ApiProperty({ example: 'Ab3xYz9' })
  linkCode!: string;

  @ApiProperty({ example: 'https://example.com/dolg-clanek' })
  linkTargetUrl!: string;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  linkDisabledAt!: string | null;

  @ApiProperty()
  reason!: string;

  @ApiProperty({ enum: AbuseReportStatus })
  status!: AbuseReportStatus;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class ResolveReportResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: AbuseReportStatus })
  status!: AbuseReportStatus;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class AdminDisableResponseDto {
  @ApiProperty({ type: LinkResponseDto })
  link!: LinkResponseDto;

  @ApiProperty({ example: 2, description: 'Število odprtih prijav, ki so bile ob onemogočitvi označene kot rešene.' })
  resolvedReports!: number;
}
