import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class CreateReportDto {
  @ApiProperty({ example: 'Povezava vodi na lažno prijavno stran.', minLength: 5, maxLength: 1000 })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Razlog mora biti besedilo.' })
  @Length(5, 1000, { message: 'Razlog mora imeti od 5 do 1000 znakov.' })
  reason!: string;
}
