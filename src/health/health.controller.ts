import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { HealthService, HealthStatus } from './health.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Preveri delovanje API-ja in povezavo z bazo (S-23)' })
  @ApiOkResponse({
    description: 'Strežnik in baza delujeta.',
    schema: {
      example: {
        status: 'ok',
        database: 'up',
        timestamp: '2026-12-26T15:00:00.000Z',
      },
    },
  })
  @ApiServiceUnavailableResponse({ description: 'Baza ni dosegljiva.' })
  getHealth(): Promise<HealthStatus> {
    return this.healthService.check();
  }
}
