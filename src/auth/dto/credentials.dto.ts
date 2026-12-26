import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';

/** Shared credentials contract for registration and login (S-07, S-08). */
export class CredentialsDto {
  @ApiProperty({ example: 'ana@example.com', maxLength: 255 })
  @IsEmail({}, { message: 'Vnesite veljaven e-poštni naslov.' })
  @MaxLength(255, { message: 'E-poštni naslov je lahko dolg največ 255 znakov.' })
  email!: string;

  @ApiProperty({ example: 'testno-geslo-123', minLength: 8, maxLength: 72 })
  @IsString()
  @Length(8, 72, { message: 'Geslo mora imeti od 8 do 72 znakov.' })
  password!: string;
}
