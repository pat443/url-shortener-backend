import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { getConfiguredOwnHostnames } from '../common/config/env';
import { getSkipTake, PageQueryDto } from '../common/dto/page-query.dto';
import { isPgUniqueViolation } from '../common/utils/pg-error';
import { RateLimitService } from '../rate-limit/rate-limit.service';
import { CreateLinkDto } from './dto/create-link.dto';
import {
  LinkResponseDto,
  LinkStatsResponseDto,
  toLinkResponse,
} from './dto/link-response.dto';
import { StatsQueryDto } from './dto/stats-query.dto';
import { UpdateLinkDto } from './dto/update-link.dto';
import { Link } from './link.entity';
import {
  generateBase62Code,
  getCustomCodeError,
  getTargetUrlError,
  isReservedCode,
  normalizeOwnHostnames,
} from './link-rules';
import { LinksRepository } from './links.repository';

const BCRYPT_ROUNDS = 12;
const CREATE_LIMIT_PER_HOUR = 20;
const CREATE_WINDOW_SECONDS = 60 * 60;
const STATS_DEFAULT_RANGE_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class LinksService {
  constructor(
    private readonly linksRepository: LinksRepository,
    private readonly rateLimitService: RateLimitService,
  ) {}

  async createLink(ownerId: string, dto: CreateLinkDto, requestHostname?: string): Promise<LinkResponseDto> {
    // R5: at most 20 created links per hour per user.
    await this.rateLimitService.assertAllowed(
      `create:${ownerId}`,
      CREATE_LIMIT_PER_HOUR,
      CREATE_WINDOW_SECONDS,
      'Dosegli ste največ 20 ustvarjenih povezav na uro. Poskusite znova pozneje.',
    );

    const targetUrl = this.validateTargetUrl(dto.targetUrl, requestHostname);
    const passwordHash = dto.password !== undefined ? await bcrypt.hash(dto.password, BCRYPT_ROUNDS) : null;
    const expiresAt =
      dto.expiresAt !== undefined ? this.parseDate(dto.expiresAt, 'Datum poteka ni veljaven.') : null;
    const maxClicks = dto.maxClicks ?? null;

    if (dto.code !== undefined) {
      const customCode = dto.code.trim();
      const codeError = getCustomCodeError(customCode);
      if (codeError) {
        throw new BadRequestException(codeError);
      }
      const existing = await this.linksRepository.findByCode(customCode);
      if (existing) {
        throw new ConflictException('Koda je že zasedena. Izberite drugo kodo.');
      }
      try {
        const link = await this.linksRepository.create({
          code: customCode,
          ownerId,
          targetUrl,
          passwordHash,
          expiresAt,
          maxClicks,
        });
        return toLinkResponse(link);
      } catch (error) {
        if (isPgUniqueViolation(error)) {
          throw new ConflictException('Koda je že zasedena. Izberite drugo kodo.');
        }
        throw error;
      }
    }

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const code = await this.generateUniqueCode();
      try {
        const link = await this.linksRepository.create({
          code,
          ownerId,
          targetUrl,
          passwordHash,
          expiresAt,
          maxClicks,
        });
        return toLinkResponse(link);
      } catch (error) {
        if (!isPgUniqueViolation(error)) {
          throw error;
        }
      }
    }
    throw new ConflictException('Ni bilo mogoče ustvariti edinstvene kode. Poskusite znova.');
  }

  async listLinks(
    ownerId: string,
    query: PageQueryDto,
  ): Promise<{ items: LinkResponseDto[]; total: number; page: number; limit: number }> {
    const { skip, take, page, limit } = getSkipTake(query);
    const [links, total] = await this.linksRepository.findAndCountByOwner(ownerId, skip, take);
    return { items: links.map((link) => toLinkResponse(link)), total, page, limit };
  }

  async getLink(id: string, ownerId: string): Promise<LinkResponseDto> {
    const link = await this.getOwnedLink(id, ownerId);
    return toLinkResponse(link);
  }

  async updateLink(
    id: string,
    ownerId: string,
    dto: UpdateLinkDto,
    requestHostname?: string,
  ): Promise<LinkResponseDto> {
    const link = await this.getOwnedLink(id, ownerId);

    if (dto.targetUrl !== undefined) {
      link.targetUrl = this.validateTargetUrl(dto.targetUrl, requestHostname);
    }
    if (dto.password !== undefined) {
      link.passwordHash =
        dto.password === null ? null : await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    }
    if (dto.expiresAt !== undefined) {
      link.expiresAt =
        dto.expiresAt === null
          ? null
          : this.parseDate(dto.expiresAt, 'Datum poteka ni veljaven.');
    }
    if (dto.maxClicks !== undefined) {
      link.maxClicks = dto.maxClicks;
    }

    const saved = await this.linksRepository.save(link);
    return toLinkResponse(saved);
  }

  async deleteLink(id: string, ownerId: string): Promise<void> {
    const link = await this.getOwnedLink(id, ownerId);
    await this.linksRepository.delete(link);
  }

  async getStats(id: string, ownerId: string, query: StatsQueryDto): Promise<LinkStatsResponseDto> {
    const link = await this.getOwnedLink(id, ownerId);
    const now = new Date();
    const to = query.to !== undefined ? this.parseDate(query.to, 'Parameter "to" ni veljaven datum.') : now;
    const from =
      query.from !== undefined
        ? this.parseDate(query.from, 'Parameter "from" ni veljaven datum.')
        : new Date(to.getTime() - STATS_DEFAULT_RANGE_MS);

    if (from.getTime() > to.getTime()) {
      throw new BadRequestException('Parameter "from" mora biti pred parametrom "to".');
    }

    const includeBots = query.includeBots === true;
    const aggregates = await this.linksRepository.getStats(link.id, from, to, includeBots);

    return {
      linkId: link.id,
      from: from.toISOString(),
      to: to.toISOString(),
      includeBots,
      ...aggregates,
    };
  }

  /** Used by admins (E6); disabling is idempotent and leaves owner data intact. */
  async disableLinkByAdmin(id: string): Promise<LinkResponseDto> {
    const existing = await this.linksRepository.findById(id);
    if (!existing) {
      throw new NotFoundException('Povezava ne obstaja.');
    }
    const disabled = await this.linksRepository.disableLink(id);
    if (!disabled) {
      throw new NotFoundException('Povezava ne obstaja.');
    }
    return toLinkResponse(disabled);
  }

  private async getOwnedLink(id: string, ownerId: string): Promise<Link> {
    const link = await this.linksRepository.findById(id);
    if (!link || link.ownerId !== ownerId) {
      // S-09: 404 also hides resources that exist but must not be visible to this user.
      throw new NotFoundException('Povezava ne obstaja.');
    }
    return link;
  }

  private async generateUniqueCode(): Promise<string> {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const code = generateBase62Code();
      if (isReservedCode(code)) {
        continue;
      }
      const existing = await this.linksRepository.findByCode(code);
      if (!existing) {
        return code;
      }
    }
    throw new Error('Ni bilo mogoče ustvariti edinstvene kode.');
  }

  private validateTargetUrl(rawValue: string, requestHostname?: string): string {
    const ownHosts = normalizeOwnHostnames([
      ...getConfiguredOwnHostnames(),
      ...(requestHostname ? [requestHostname] : []),
    ]);
    const error = getTargetUrlError(rawValue, ownHosts);
    if (error) {
      throw new BadRequestException(error);
    }
    return rawValue.trim();
  }

  private parseDate(value: string, errorMessage: string): Date {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException(errorMessage);
    }
    return date;
  }
}
