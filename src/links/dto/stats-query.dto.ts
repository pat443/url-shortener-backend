import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsISO8601, IsOptional } from 'class-validator';

function toBooleanFlag(value: unknown): unknown {
  if (value === true || value === 'true' || value === '1') {
    return true;
  }
  if (value === false || value === 'false' || value === '0') {
    return false;
  }
  // Leave anything else untouched so @IsBoolean rejects it with 400.
  return value;
}

export class StatsQueryDto {
  @ApiPropertyOptional({ format: 'date-time', description: 'Začetek obdobja (ISO 8601). Privzeto 30 dni pred "to".' })
  @IsOptional()
  @IsISO8601({}, { message: 'Parameter "from" mora biti v obliki ISO 8601.' })
  from?: string;

  @ApiPropertyOptional({ format: 'date-time', description: 'Konec obdobja (ISO 8601). Privzeto trenutni čas.' })
  @IsOptional()
  @IsISO8601({}, { message: 'Parameter "to" mora biti v obliki ISO 8601.' })
  to?: string;

  @ApiPropertyOptional({ default: false, description: 'Ali naj povzetek in dnevna serija vključujeta bote (O1).' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => toBooleanFlag(value))
  @IsBoolean({ message: 'Parameter "includeBots" mora biti true ali false.' })
  includeBots: boolean = false;
}
