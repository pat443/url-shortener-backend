import {
  BadRequestException,
  ForbiddenException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { Response } from 'express';
import { ClicksRepository } from '../clicks/clicks.repository';
import {
  getConfiguredOwnHostnames,
  getFrontendUrl,
  requireEnv,
} from '../common/config/env';
import { RateLimitException } from '../common/exceptions/rate-limit.exception';
import { detectDevice, extractReferrerHost } from '../common/utils/user-agent';
import { computeVisitorHash } from '../common/utils/visitor-hash';
import { Link } from '../links/link.entity';
import { LinksRepository } from '../links/links.repository';
import { RateLimitService } from '../rate-limit/rate-limit.service';
import { UnlockLinkDto } from './dto/unlock.dto';
import { UnlockResponseDto } from './dto/unlock-response.dto';

const REDIRECT_LIMIT_PER_MINUTE = 60;
const REDIRECT_WINDOW_SECONDS = 60;
const UNLOCK_MAX_FAILURES = 5;
const UNLOCK_WINDOW_SECONDS = 15 * 60;

export interface RedirectContext {
  ip: string;
  userAgent: string;
  referer?: string;
  accept?: string;
}

@Injectable()
export class RedirectService {
  constructor(
    private readonly linksRepository: LinksRepository,
    private readonly clicksRepository: ClicksRepository,
    private readonly rateLimitService: RateLimitService,
  ) {}

  /** E1, R3, R4, R5, R6, R7, P2. */
  async handleRedirect(code: string, context: RedirectContext, response: Response): Promise<void> {
    const ip = context.ip || 'neznan';

    // R5: at most 60 redirects per minute per IP.
    const limit = await this.rateLimitService.consume(
      `redirect:${ip}`,
      REDIRECT_LIMIT_PER_MINUTE,
      REDIRECT_WINDOW_SECONDS,
    );
    if (!limit.allowed) {
      throw new RateLimitException(
        'Preveč zahtev na tem naslovu. Poskusite znova pozneje.',
        limit.retryAfterSeconds,
      );
    }

    const wantsHtml = (context.accept ?? '').toLowerCase().includes('text/html');
    const link = await this.linksRepository.findByCode(code);

    if (!link) {
      this.handleNotFound(code, wantsHtml, response);
      return;
    }

    if (this.isInactive(link, new Date())) {
      this.handleInactive(code, wantsHtml, response);
      return;
    }

    // R7 / ADR-002: password-protected links redirect to the unlock screen and do NOT count a click.
    if (link.passwordHash !== null) {
      this.sendRedirect(response, `${getFrontendUrl()}/unlock/${encodeURIComponent(link.code)}`);
      return;
    }

    const consumed = await this.recordClick(link, context);
    if (!consumed) {
      this.handleInactive(code, wantsHtml, response);
      return;
    }

    this.sendRedirect(response, consumed.targetUrl);
  }

  /** E7, R7, K5: verify password, count failures per (link, IP), only consume a click on success. */
  async unlock(code: string, dto: UnlockLinkDto, context: RedirectContext): Promise<UnlockResponseDto> {
    const ip = context.ip || 'neznan';
    const link = await this.linksRepository.findByCode(code);
    if (!link) {
      throw new NotFoundException('Povezava ne obstaja.');
    }
    if (this.isInactive(link, new Date())) {
      throw new GoneException('Povezava ni več aktivna (potekla, izčrpana ali onemogočena).');
    }
    if (link.passwordHash === null) {
      throw new BadRequestException('Ta povezava ni zaščitena z geslom.');
    }

    const failureKey = `unlock:${link.id}:${ip}`;
    const failures = await this.rateLimitService.peek(failureKey);
    if (failures && failures.count >= UNLOCK_MAX_FAILURES) {
      const retryAfterSeconds = Math.max(1, Math.ceil((failures.resetAt.getTime() - Date.now()) / 1000));
      throw new RateLimitException(
        'Preveč napačnih poskusov gesla. Poskusite znova pozneje.',
        retryAfterSeconds,
      );
    }

    const passwordMatches = await bcrypt.compare(dto.password, link.passwordHash);
    if (!passwordMatches) {
      await this.rateLimitService.registerFailure(failureKey, UNLOCK_WINDOW_SECONDS);
      throw new ForbiddenException('Napačno geslo.');
    }

    await this.rateLimitService.clear(failureKey);
    const consumed = await this.recordClick(link, context);
    if (!consumed) {
      throw new GoneException('Povezava ni več aktivna (potekla, izčrpana ali onemogočena).');
    }

    return { targetUrl: consumed.targetUrl };
  }

  private async recordClick(link: Link, context: RedirectContext): Promise<{ targetUrl: string } | null> {
    const now = new Date();
    const ip = context.ip || 'neznan';
    const userAgent = context.userAgent;
    const visitorHash = computeVisitorHash(requireEnv('HMAC_SECRET'), ip, userAgent, now);
    const device = detectDevice(userAgent);
    const referrerHost = this.extractNonOwnReferrerHost(context.referer);

    return this.clicksRepository.consumeClick(link.id, {
      clickedAt: now,
      referrerHost,
      device,
      visitorHash,
    });
  }

  private extractNonOwnReferrerHost(referer: string | undefined): string | null {
    const host = extractReferrerHost(referer);
    if (!host) {
      return null;
    }
    const ownHosts = getConfiguredOwnHostnames();
    if (ownHosts.some((own) => host === own || host.endsWith(`.${own}`))) {
      return null;
    }
    return host;
  }

  private isInactive(link: Link, now: Date): boolean {
    if (link.disabledAt !== null) {
      return true;
    }
    if (link.expiresAt !== null && link.expiresAt.getTime() <= now.getTime()) {
      return true;
    }
    if (link.maxClicks !== null && link.clickCount >= link.maxClicks) {
      return true;
    }
    return false;
  }

  private handleNotFound(code: string, wantsHtml: boolean, response: Response): void {
    if (wantsHtml) {
      // ADR-008: real browser navigations land on the friendly U3 error page;
      // API clients still receive the contractual 404 JSON status.
      this.sendRedirect(
        response,
        `${getFrontendUrl()}/error?status=404&code=${encodeURIComponent(code)}`,
      );
      return;
    }
    throw new NotFoundException('Povezava ne obstaja.');
  }

  private handleInactive(code: string, wantsHtml: boolean, response: Response): void {
    if (wantsHtml) {
      this.sendRedirect(
        response,
        `${getFrontendUrl()}/error?status=410&code=${encodeURIComponent(code)}`,
      );
      return;
    }
    throw new GoneException('Povezava ni več aktivna (potekla, izčrpana ali onemogočena).');
  }

  private sendRedirect(response: Response, location: string): void {
    // R3 / P2: always 302 (never 301) with Cache-Control: no-store so revocation is immediate.
    response.status(302);
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Location', location);
    response.end();
  }
}
