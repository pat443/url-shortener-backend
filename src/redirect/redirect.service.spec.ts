import { GoneException, NotFoundException } from '@nestjs/common';
import { Response } from 'express';
import * as bcrypt from 'bcryptjs';
import { ClicksRepository } from '../clicks/clicks.repository';
import { RateLimitException } from '../common/exceptions/rate-limit.exception';
import { Link } from '../links/link.entity';
import { LinksRepository } from '../links/links.repository';
import { RateLimitService } from '../rate-limit/rate-limit.service';
import { RedirectService } from './redirect.service';

interface MockResponse {
  statusCode: number | null;
  headers: Record<string, string>;
  ended: boolean;
  status: (code: number) => MockResponse;
  setHeader: (name: string, value: string) => MockResponse;
  end: () => MockResponse;
}

function createMockResponse(): MockResponse {
  const response: MockResponse = {
    statusCode: null,
    headers: {},
    ended: false,
    status(code: number) {
      response.statusCode = code;
      return response;
    },
    setHeader(name: string, value: string) {
      response.headers[name.toLowerCase()] = value;
      return response;
    },
    end() {
      response.ended = true;
      return response;
    },
  };
  return response;
}

function createLink(overrides: Partial<Link> = {}): Link {
  const now = new Date('2026-12-20T10:00:00.000Z');
  return {
    id: '11111111-1111-4111-8111-111111111111',
    code: 'Test123',
    ownerId: '22222222-2222-4222-8222-222222222222',
    targetUrl: 'https://example.com/cilj',
    passwordHash: null,
    expiresAt: null,
    maxClicks: null,
    clickCount: 0,
    disabledAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('RedirectService (E1, E7, R3, R4, R5, R7, K5)', () => {
  const originalHmacSecret = process.env.HMAC_SECRET;
  const originalFrontendUrl = process.env.FRONTEND_URL;

  beforeAll(() => {
    process.env.HMAC_SECRET = 'test-hmac-secret';
    process.env.FRONTEND_URL = 'https://frontend.example.com';
  });

  afterAll(() => {
    process.env.HMAC_SECRET = originalHmacSecret;
    process.env.FRONTEND_URL = originalFrontendUrl;
  });

  function setup(overrides: {
    link?: Link | null;
    redirectAllowed?: boolean;
    consumeClickResult?: { targetUrl: string } | null;
    peekResult?: { count: number; resetAt: Date } | null;
  } = {}) {
    const link = overrides.link === undefined ? createLink() : overrides.link;
    const linksRepository = {
      findByCode: jest.fn().mockResolvedValue(link),
    } as unknown as LinksRepository;
    const clicksRepository = {
      consumeClick: jest
        .fn()
        .mockResolvedValue(
          overrides.consumeClickResult === undefined
            ? { targetUrl: 'https://example.com/cilj' }
            : overrides.consumeClickResult,
        ),
    } as unknown as ClicksRepository;
    const rateLimitService = {
      consume: jest.fn().mockResolvedValue({
        allowed: overrides.redirectAllowed ?? true,
        count: 1,
        retryAfterSeconds: 30,
      }),
      peek: jest.fn().mockResolvedValue(overrides.peekResult ?? null),
      registerFailure: jest.fn().mockResolvedValue({ count: 1, resetAt: new Date(Date.now() + 900_000) }),
      clear: jest.fn().mockResolvedValue(undefined),
    } as unknown as RateLimitService;
    const service = new RedirectService(linksRepository, clicksRepository, rateLimitService);
    return { service, linksRepository, clicksRepository, rateLimitService };
  }

  it('returns 302 with Cache-Control: no-store and records a click (R3, R6)', async () => {
    const { service, clicksRepository } = setup();
    const response = createMockResponse();
    await service.handleRedirect(
      'Test123',
      { ip: '203.0.113.5', userAgent: 'Mozilla/5.0 (Windows NT 10.0)', referer: 'https://google.com/search' },
      response as unknown as Response,
    );
    expect(response.statusCode).toBe(302);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['location']).toBe('https://example.com/cilj');
    expect(clicksRepository.consumeClick).toHaveBeenCalledTimes(1);
    const callArgs = (clicksRepository.consumeClick as jest.Mock).mock.calls[0] as [
      string,
      { referrerHost: string | null; device: string; visitorHash: string },
    ];
    expect(callArgs[1].device).toBe('DESKTOP');
    expect(callArgs[1].referrerHost).toBe('google.com');
    expect(JSON.stringify(callArgs[1])).not.toContain('203.0.113.5');
  });

  it('returns 404 for unknown codes', async () => {
    const { service } = setup({ link: null });
    await expect(
      service.handleRedirect('unknown', { ip: '203.0.113.5', userAgent: 'curl/8.0' }, createMockResponse() as unknown as Response),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns 410 and does not consume a click for expired, disabled or exhausted links (K4)', async () => {
    const disabled = setup({ link: createLink({ disabledAt: new Date('2026-12-21T00:00:00.000Z') }) });
    await expect(
      disabled.service.handleRedirect(
        'Test123',
        { ip: '203.0.113.5', userAgent: 'Mozilla/5.0 (Windows NT 10.0)' },
        createMockResponse() as unknown as Response,
      ),
    ).rejects.toBeInstanceOf(GoneException);
    expect(disabled.clicksRepository.consumeClick).not.toHaveBeenCalled();

    const expired = setup({ link: createLink({ expiresAt: new Date('2020-01-01T00:00:00.000Z') }) });
    await expect(
      expired.service.handleRedirect(
        'Test123',
        { ip: '203.0.113.5', userAgent: 'Mozilla/5.0 (Windows NT 10.0)' },
        createMockResponse() as unknown as Response,
      ),
    ).rejects.toBeInstanceOf(GoneException);

    const exhausted = setup({ link: createLink({ maxClicks: 1, clickCount: 1 }) });
    await expect(
      exhausted.service.handleRedirect(
        'Test123',
        { ip: '203.0.113.5', userAgent: 'Mozilla/5.0 (Windows NT 10.0)' },
        createMockResponse() as unknown as Response,
      ),
    ).rejects.toBeInstanceOf(GoneException);
    expect(exhausted.clicksRepository.consumeClick).not.toHaveBeenCalled();
  });

  it('sends password-protected links to the frontend unlock page without counting a click (ADR-002, K5)', async () => {
    const { service, clicksRepository } = setup({
      link: createLink({ passwordHash: bcrypt.hashSync('tajno-geslo', 4) }),
    });
    const response = createMockResponse();
    await service.handleRedirect(
      'Test123',
      { ip: '203.0.113.5', userAgent: 'Mozilla/5.0 (Windows NT 10.0)' },
      response as unknown as Response,
    );
    expect(response.statusCode).toBe(302);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['location']).toBe('https://frontend.example.com/unlock/Test123');
    expect(clicksRepository.consumeClick).not.toHaveBeenCalled();
  });

  it('throws 429 with Retry-After when the redirect limit is exceeded (K1)', async () => {
    const { service, linksRepository } = setup({ redirectAllowed: false });
    await expect(
      service.handleRedirect(
        'Test123',
        { ip: '203.0.113.5', userAgent: 'curl/8.0' },
        createMockResponse() as unknown as Response,
      ),
    ).rejects.toMatchObject({ retryAfterSeconds: 30 });
    expect(linksRepository.findByCode).not.toHaveBeenCalled();
  });

  it('unlock: wrong password returns 403, registers failure and never consumes a click (K5)', async () => {
    const { service, clicksRepository, rateLimitService } = setup({
      link: createLink({ passwordHash: bcrypt.hashSync('tajno-geslo', 4), maxClicks: 1 }),
    });
    await expect(
      service.unlock('Test123', { password: 'napacno' }, { ip: '203.0.113.5', userAgent: 'Mozilla/5.0' }),
    ).rejects.toMatchObject({ status: 403 });
    expect(rateLimitService.registerFailure).toHaveBeenCalledWith('unlock:11111111-1111-4111-8111-111111111111:203.0.113.5', 900);
    expect(clicksRepository.consumeClick).not.toHaveBeenCalled();
  });

  it('unlock: blocks the 6th attempt with 429 when 5 wrong attempts were already recorded (K5)', async () => {
    const { service, clicksRepository } = setup({
      link: createLink({ passwordHash: bcrypt.hashSync('tajno-geslo', 4) }),
      peekResult: { count: 5, resetAt: new Date(Date.now() + 600_000) },
    });
    await expect(
      service.unlock('Test123', { password: 'tajno-geslo' }, { ip: '203.0.113.5', userAgent: 'Mozilla/5.0' }),
    ).rejects.toBeInstanceOf(RateLimitException);
    expect(clicksRepository.consumeClick).not.toHaveBeenCalled();
  });

  it('unlock: correct password clears failures, consumes one click and returns the target URL', async () => {
    const { service, clicksRepository, rateLimitService } = setup({
      link: createLink({ passwordHash: bcrypt.hashSync('tajno-geslo', 4), maxClicks: 1 }),
      consumeClickResult: { targetUrl: 'https://example.com/cilj' },
    });
    const result = await service.unlock(
      'Test123',
      { password: 'tajno-geslo' },
      { ip: '203.0.113.5', userAgent: 'Mozilla/5.0' },
    );
    expect(result).toEqual({ targetUrl: 'https://example.com/cilj' });
    expect(rateLimitService.clear).toHaveBeenCalledTimes(1);
    expect(clicksRepository.consumeClick).toHaveBeenCalledTimes(1);
  });

  it('unlock: returns 410 when the click limit was exhausted concurrently', async () => {
    const { service } = setup({
      link: createLink({ passwordHash: bcrypt.hashSync('tajno-geslo', 4), maxClicks: 1 }),
      consumeClickResult: null,
    });
    await expect(
      service.unlock('Test123', { password: 'tajno-geslo' }, { ip: '203.0.113.5', userAgent: 'Mozilla/5.0' }),
    ).rejects.toBeInstanceOf(GoneException);
  });
});
