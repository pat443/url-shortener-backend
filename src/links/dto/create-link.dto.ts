import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsISO8601,
  IsInt,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { CUSTOM_CODE_REGEX } from '../link-rules';

export const MAX_CLICKS_LIMIT = 10_000_000;

/**
 * Optional-but-not-nullable field: undefined skips validation (field omitted),
 * while explicit null is validated and rejected with 400.
 */
export function isFieldDefined(_object: object, value: unknown): boolean {
  return value !== undefined;
}

export class CreateLinkDto {
  @ApiProperty({ example: 'https://example.com/dolg-clanek', maxLength: 2048 })
  @IsString()
  @MinLength(1, { message: 'Ciljni URL je obvezen.' })
  @MaxLength(2048, { message: 'Ciljni URL je lahko dolg največ 2048 znakov.' })
  targetUrl!: string;

  @ApiPropertyOptional({
    example: 'moja-koda',
    description: 'Neobvezna lastna koda: 4–20 znakov [A-Za-z0-9-]. Brez nje se ustvari naključna 7-znakovna koda.',
  })
  @ValidateIf(isFieldDefined)
  @IsString()
  @Matches(CUSTOM_CODE_REGEX, {
    message: 'Lastna koda mora imeti 4–20 znakov (dovoljene so črke A–Z, a–z, števke 0–9 in vezaj).',
  })
  code?: string;

  @ApiPropertyOptional({ minLength: 4, maxLength: 72, description: 'Neobvezno geslo za dostop do povezave.' })
  @ValidateIf(isFieldDefined)
  @IsString()
  @Length(4, 72, { message: 'Geslo povezave mora imeti od 4 do 72 znakov.' })
  password?: string;

  @ApiPropertyOptional({ format: 'date-time', example: '2026-12-31T22:59:00.000Z' })
  @ValidateIf(isFieldDefined)
  @IsISO8601({}, { message: 'Datum poteka mora biti v obliki ISO 8601.' })
  expiresAt?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_CLICKS_LIMIT, example: 100 })
  @ValidateIf(isFieldDefined)
  @IsInt({ message: 'Največje število klikov mora biti celo število.' })
  @Min(1, { message: 'Največje število klikov mora biti vsaj 1.' })
  @Max(MAX_CLICKS_LIMIT)
  maxClicks?: number;
}
