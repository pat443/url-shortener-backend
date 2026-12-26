import { ApiProperty } from '@nestjs/swagger';

export class UnlockResponseDto {
  @ApiProperty({ example: 'https://example.com/dolg-clanek' })
  targetUrl!: string;
}
