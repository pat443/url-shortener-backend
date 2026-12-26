import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../users/user.entity';

export class AuthUserDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ana@example.com' })
  email!: string;

  @ApiProperty({ enum: UserRole, example: UserRole.USER })
  role!: UserRole;
}

export class AuthResponseDto {
  @ApiProperty({ description: 'JWT žeton za glavo Authorization: Bearer <token>.' })
  accessToken!: string;

  @ApiProperty({ type: AuthUserDto })
  user!: AuthUserDto;
}
