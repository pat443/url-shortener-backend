import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class UnlockLinkDto {
  @ApiProperty({ example: 'tajno-geslo', description: 'Geslo povezave.' })
  @IsString()
  @MinLength(1, { message: 'Geslo je obvezno.' })
  @MaxLength(72, { message: 'Geslo je lahko dolgo največ 72 znakov.' })
  password!: string;
}
