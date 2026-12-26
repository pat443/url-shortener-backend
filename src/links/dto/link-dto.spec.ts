import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateLinkDto } from './create-link.dto';
import { StatsQueryDto } from './stats-query.dto';
import { UpdateLinkDto } from './update-link.dto';

const VALIDATION_OPTIONS = { whitelist: true, forbidNonWhitelisted: true };

describe('DTO validacija povezav in statistike', () => {
  it('CreateLinkDto: eksplicitni null pri neobveznih poljih zavrne (400), izpuščena polja pa so veljavna', async () => {
    const withNulls = plainToInstance(CreateLinkDto, {
      targetUrl: 'https://example.com',
      code: null,
      password: null,
      expiresAt: null,
      maxClicks: null,
    });
    const nullErrors = await validate(withNulls, VALIDATION_OPTIONS);
    expect(nullErrors.map((error) => error.property).sort()).toEqual([
      'code',
      'expiresAt',
      'maxClicks',
      'password',
    ]);

    const omitted = plainToInstance(CreateLinkDto, { targetUrl: 'https://example.com' });
    expect(await validate(omitted, VALIDATION_OPTIONS)).toHaveLength(0);
  });

  it('UpdateLinkDto: null počisti omejitve, sprememba kode pa ni dovoljena', async () => {
    const clear = plainToInstance(UpdateLinkDto, { password: null, expiresAt: null, maxClicks: null });
    expect(await validate(clear, VALIDATION_OPTIONS)).toHaveLength(0);

    const withCode = plainToInstance(UpdateLinkDto, { code: 'nova-koda' });
    const errors = await validate(withCode, VALIDATION_OPTIONS);
    expect(errors.some((error) => error.property === 'code')).toBe(true);
  });

  it('StatsQueryDto: includeBots sprejme true/false/1/0 in zavrne druge vrednosti', async () => {
    const cases: Array<[string, boolean]> = [
      ['true', true],
      ['false', false],
      ['1', true],
      ['0', false],
    ];
    for (const [value, expected] of cases) {
      const dto = plainToInstance(StatsQueryDto, { includeBots: value });
      expect(await validate(dto)).toHaveLength(0);
      expect(dto.includeBots).toBe(expected);
    }

    const invalid = plainToInstance(StatsQueryDto, { includeBots: 'morda' });
    const errors = await validate(invalid);
    expect(errors.some((error) => error.property === 'includeBots')).toBe(true);
  });
});
