import { Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JobSecretGuard } from './job-secret.guard';
import { CleanupResult, JobsService } from './jobs.service';

@ApiTags('internal-jobs')
@ApiHeader({
  name: 'X-Job-Secret',
  description: 'Skupna skrivnost zunanjega razporejevalnika (S-18).',
  required: true,
})
@ApiUnauthorizedResponse({ description: 'Manjka ali je napačen X-Job-Secret (401).' })
@UseGuards(JobSecretGuard)
@Controller('internal/jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Post('cleanup')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Počisti potekla okna omejevalnika zahtev; varno za večkratni zagon (S-18, O2)',
  })
  @ApiOkResponse({
    description: 'Število izbrisanih poteklih vnosov in čas izvedbe (UTC ISO 8601).',
    schema: {
      example: { deletedExpiredRateLimits: 3, ranAt: '2026-12-26T15:00:00.000Z' },
    },
  })
  cleanup(): Promise<CleanupResult> {
    return this.jobsService.cleanup();
  }
}
