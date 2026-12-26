import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request, Response } from 'express';
import { AuthUser } from '../common/auth/auth.types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PageQueryDto } from '../common/dto/page-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateLinkDto } from './dto/create-link.dto';
import { LinkResponseDto, LinkStatsResponseDto } from './dto/link-response.dto';
import { StatsQueryDto } from './dto/stats-query.dto';
import { UpdateLinkDto } from './dto/update-link.dto';
import { LinksService } from './links.service';

@ApiTags('links')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Manjka ali je neveljaven JWT (401).' })
@UseGuards(JwtAuthGuard)
@Controller('links')
export class LinksController {
  constructor(private readonly linksService: LinksService) {}

  @Post()
  @ApiOperation({ summary: 'Ustvari kratko povezavo (E2, R1, R2, R5)' })
  @ApiCreatedResponse({ type: LinkResponseDto, description: 'Povezava je ustvarjena.' })
  @ApiBadRequestResponse({ description: 'Neveljaven URL, shema, lastna domena, koda ali geslo (400).' })
  @ApiConflictResponse({ description: 'Lastna koda je že zasedena (409).' })
  @ApiTooManyRequestsResponse({ description: 'Več kot 20 ustvarjenih povezav na uro (429 + Retry-After).' })
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateLinkDto,
    @Req() request: Request,
  ): Promise<LinkResponseDto> {
    return this.linksService.createLink(user.id, dto, request.hostname);
  }

  @Get()
  @ApiOperation({ summary: 'Seznam lastnih povezav s stranjenjem (E2, S-11)' })
  @ApiOkResponse({
    type: [LinkResponseDto],
    description: 'Stran seznama povezav; skupno število je v glavi X-Total-Count.',
  })
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: PageQueryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<LinkResponseDto[]> {
    const result = await this.linksService.listLinks(user.id, query);
    response.setHeader('X-Total-Count', String(result.total));
    return result.items;
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Statistika klikov povezave: dnevi, naprave, viri, unikatni obiskovalci (E4)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LinkStatsResponseDto })
  @ApiBadRequestResponse({ description: 'Neveljaven datumski parameter (400).' })
  @ApiNotFoundResponse({ description: 'Povezava ne obstaja ali ni vaša (404).' })
  getStats(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: StatsQueryDto,
  ): Promise<LinkStatsResponseDto> {
    return this.linksService.getStats(id, user.id, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Podrobnosti lastne povezave (E2)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LinkResponseDto })
  @ApiNotFoundResponse({ description: 'Povezava ne obstaja ali ni vaša (404).' })
  getOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<LinkResponseDto> {
    return this.linksService.getLink(id, user.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Uredi lastno povezavo (E3; null odstrani neobvezno omejitev)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LinkResponseDto })
  @ApiBadRequestResponse({ description: 'Neveljavni podatki (400).' })
  @ApiNotFoundResponse({ description: 'Povezava ne obstaja ali ni vaša (404).' })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLinkDto,
    @Req() request: Request,
  ): Promise<LinkResponseDto> {
    return this.linksService.updateLink(id, user.id, dto, request.hostname);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Izbriši lastno povezavo (E3)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Povezava je izbrisana.' })
  @ApiNotFoundResponse({ description: 'Povezava ne obstaja ali ni vaša (404).' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.linksService.deleteLink(id, user.id);
  }
}
