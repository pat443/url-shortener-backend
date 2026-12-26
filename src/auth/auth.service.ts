import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { JwtPayload } from '../common/auth/auth.types';
import { isPgUniqueViolation } from '../common/utils/pg-error';
import { RateLimitService } from '../rate-limit/rate-limit.service';
import { User, UserRole } from '../users/user.entity';
import { UsersRepository } from '../users/users.repository';
import { AuthResponseDto } from './dto/auth-response.dto';
import { CredentialsDto } from './dto/credentials.dto';

const BCRYPT_ROUNDS = 12;
const LOGIN_LIMIT_PER_WINDOW = 5;
const LOGIN_WINDOW_SECONDS = 60;

@Injectable()
export class AuthService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly jwtService: JwtService,
    private readonly rateLimitService: RateLimitService,
  ) {}

  async register(dto: CredentialsDto): Promise<AuthResponseDto> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.usersRepository.findByEmail(email);
    if (existing) {
      throw new ConflictException('Uporabnik s tem e-poštnim naslovom že obstaja.');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    try {
      const user = await this.usersRepository.createUser({
        email,
        passwordHash,
        role: UserRole.USER,
      });
      return this.buildAuthResponse(user);
    } catch (error) {
      if (isPgUniqueViolation(error)) {
        throw new ConflictException('Uporabnik s tem e-poštnim naslovom že obstaja.');
      }
      throw error;
    }
  }

  async login(dto: CredentialsDto, ip: string): Promise<AuthResponseDto> {
    // S-22: at most 5 login attempts per minute per IP, durable in PostgreSQL (O2).
    await this.rateLimitService.assertAllowed(
      `login:${ip}`,
      LOGIN_LIMIT_PER_WINDOW,
      LOGIN_WINDOW_SECONDS,
      'Preveč poskusov prijave. Poskusite znova pozneje.',
    );

    const email = dto.email.trim().toLowerCase();
    const user = await this.usersRepository.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Napačen e-poštni naslov ali geslo.');
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedException('Napačen e-poštni naslov ali geslo.');
    }

    return this.buildAuthResponse(user);
  }

  private async buildAuthResponse(user: User): Promise<AuthResponseDto> {
    const payload: JwtPayload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = await this.jwtService.signAsync(payload);
    return {
      accessToken,
      user: { id: user.id, email: user.email, role: user.role },
    };
  }
}
