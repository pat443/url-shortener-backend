import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PageQueryDto } from '../../common/dto/page-query.dto';
import { AbuseReportStatus } from '../abuse-report.entity';

export class ListReportsQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: AbuseReportStatus, description: 'Neobvezni filter po statusu prijave.' })
  @IsOptional()
  @IsEnum(AbuseReportStatus)
  status?: AbuseReportStatus;
}
