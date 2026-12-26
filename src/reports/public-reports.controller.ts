import { Body, Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CreateReportDto } from './dto/create-report.dto';
import { AbuseReportCreatedDto } from './dto/report-response.dto';
import { ReportsService } from './reports.service';

@ApiTags('reports')
@Controller('r')
export class PublicReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post(':code/report')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Javna prijava zlorabe povezave (E5, T3)' })
  @ApiParam({ name: 'code', example: 'Ab3xYz9' })
  @ApiCreatedResponse({ type: AbuseReportCreatedDto, description: 'Prijava je zabeležena s statusom OPEN.' })
  @ApiBadRequestResponse({ description: 'Razlog mora imeti 5–1000 znakov (400).' })
  @ApiNotFoundResponse({ description: 'Koda ne obstaja (404).' })
  createReport(
    @Param('code') code: string,
    @Body() dto: CreateReportDto,
  ): Promise<AbuseReportCreatedDto> {
    return this.reportsService.createReport(code, dto);
  }
}
