import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../users/user.entity';
import {
  AdminDisableResponseDto,
  AbuseReportResponseDto,
  ResolveReportResponseDto,
} from './dto/report-response.dto';
import { ListReportsQueryDto } from './dto/list-reports-query.dto';
import { ReportsService } from './reports.service';

@ApiTags('admin')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Manjka ali je neveljaven JWT (401).' })
@ApiForbiddenResponse({ description: 'Prijavljen uporabnik ni ADMIN (403).' })
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('reports')
  @ApiOperation({ summary: 'Seznam prijav zlorab s stranjenjem in neobveznim filtrom statusa (E6)' })
  @ApiOkResponse({
    type: [AbuseReportResponseDto],
    description: 'Stran prijav; skupno število je v glavi X-Total-Count.',
  })
  async listReports(
    @Query() query: ListReportsQueryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AbuseReportResponseDto[]> {
    const result = await this.reportsService.listReports(query);
    response.setHeader('X-Total-Count', String(result.total));
    return result.items;
  }

  @Post('reports/:id/resolve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Označi prijavo kot rešeno brez onemogočitve povezave (ADR-007)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: ResolveReportResponseDto })
  @ApiNotFoundResponse({ description: 'Prijava ne obstaja (404).' })
  resolveReport(@Param('id', ParseUUIDPipe) id: string): Promise<ResolveReportResponseDto> {
    return this.reportsService.resolveReport(id);
  }

  @Post('links/:id/disable')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Onemogoči povezavo (E6, K4); odprte prijave te povezave se samodejno rešijo (ADR-007)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: AdminDisableResponseDto })
  @ApiNotFoundResponse({ description: 'Povezava ne obstaja (404).' })
  @ApiTooManyRequestsResponse({ description: 'Omejitev zahtev (429 + Retry-After).' })
  disableLink(@Param('id', ParseUUIDPipe) id: string): Promise<AdminDisableResponseDto> {
    return this.reportsService.disableLink(id);
  }
}
