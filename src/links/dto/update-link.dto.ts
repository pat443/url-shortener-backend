import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
import { isFieldDefined, MAX_CLICKS_LIMIT } from './create-link.dto';

/**
 * PATCH semantics: omitted field = unchanged, explicit null clears an optional constraint.
 * The short code itself is immutable so already shared links never break.
 */
export class UpdateLinkDto {
  @ApiPropertyOptional({ example: 'https://example.com/nov-clanek', maxLength: 2048 })
  @ValidateIf(isFieldDefined)
  @IsString()
  @MinLength(1, { message: 'Ciljni URL je obvezen.' })
  @MaxLength(2048, { message: 'Ciljni URL je lahko dolg največ 2048 znakov.' })
  targetUrl?: string;

  @ApiPropertyOptional({ minLength: 4, maxLength: 72, nullable: true, description: 'Novo geslo; null odstrani geslo.' })
  @IsOptional()
  @IsString()
  @Length(4, 72, { message: 'Geslo povezave mora imeti od 4 do 72 znakov.' })
  password?: string | null;

  @ApiPropertyOptional({ format: 'date-time', nullable: true, description: 'Nov datum poteka; null odstrani potek.' })
  @IsOptional()
  @IsISO8601({}, { message: 'Datum poteka mora biti v obliki ISO 8601.' })
  expiresAt?: string | null;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_CLICKS_LIMIT,
    nullable: true,
    description: 'Nova omejitev klikov; null odstrani omejitev.',
  })
  @IsOptional()
  @IsInt({ message: 'Največje število klikov mora biti celo število.' })
  @Min(1, { message: 'Največje število klikov mora biti vsaj 1.' })
  @Max(MAX_CLICKS_LIMIT)
  maxClicks?: number | null;
}
