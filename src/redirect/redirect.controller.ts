import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiGoneResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Request, Response } from 'express';
import { UnlockLinkDto } from './dto/unlock.dto';
import { UnlockResponseDto } from './dto/unlock-response.dto';
import { RedirectContext, RedirectService } from './redirect.service';

function getClientIp(request: Request): string {
  return request.ip ?? request.socket.remoteAddress ?? 'neznan';
}

function getContext(request: Request): RedirectContext {
  const userAgent = request.headers['user-agent'];
  return {
    ip: getClientIp(request),
    userAgent: typeof userAgent === 'string' ? userAgent : '',
    referer: request.headers.referer,
    accept: request.headers.accept,
  };
}

@ApiTags('redirect')
@Controller('r')
export class RedirectController {
  constructor(private readonly redirectService: RedirectService) {}

  @Get(':code')
  @ApiOperation({ summary: 'Javna preusmeritev kratke povezave (E1, R3, R4, R5, R6, R7)' })
  @ApiParam({ name: 'code', example: 'Ab3xYz9' })
  @ApiResponse({
    status: 302,
    description:
      'Preusmeritev (Location: ciljni URL ali stran za geslo). Glava Cache-Control: no-store. Nikoli 301 (P2).',
  })
  @ApiNotFoundResponse({ description: 'Koda ne obstaja (404).' })
  @ApiGoneResponse({ description: 'Povezava je potekla, izčrpana ali onemogočena (410).' })
  @ApiTooManyRequestsResponse({ description: 'Več kot 60 preusmeritev/minuto z enega IP-ja (Retry-After).' })
  async redirect(
    @Param('code') code: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    await this.redirectService.handleRedirect(code, getContext(request), response);
  }

  @Post(':code/unlock')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Odklepanje povezave z geslom (E7, R7, K5)' })
  @ApiParam({ name: 'code', example: 'Ab3xYz9' })
  @ApiOkResponse({ type: UnlockResponseDto, description: 'Pravilno geslo; klik je zabeležen, vrnjen je ciljni URL.' })
  @ApiBadRequestResponse({ description: 'Povezava nima gesla ali telo je neveljavno (400).' })
  @ApiForbiddenResponse({ description: 'Napačno geslo (403). Klik se ne zabeleži in maxClicks se ne porabi.' })
  @ApiNotFoundResponse({ description: 'Koda ne obstaja (404).' })
  @ApiGoneResponse({ description: 'Povezava je potekla, izčrpana ali onemogočena (410).' })
  @ApiTooManyRequestsResponse({ description: 'Več kot 5 napačnih poskusov v 15 min na (povezava, IP) (429 + Retry-After).' })
  unlock(
    @Param('code') code: string,
    @Body() dto: UnlockLinkDto,
    @Req() request: Request,
  ): Promise<UnlockResponseDto> {
    return this.redirectService.unlock(code, dto, getContext(request));
  }
}
