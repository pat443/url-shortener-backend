import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { AuthResponseDto } from './dto/auth-response.dto';
import { CredentialsDto } from './dto/credentials.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Registracija uporabnika z najnižjo vlogo USER (S-07)' })
  @ApiCreatedResponse({ type: AuthResponseDto, description: 'Uporabnik je ustvarjen, vrnjen je JWT.' })
  @ApiBadRequestResponse({ description: 'Neveljavni e-pošta ali geslo (S-08).' })
  @ApiConflictResponse({ description: 'E-poštni naslov je že registriran.' })
  register(@Body() dto: CredentialsDto): Promise<AuthResponseDto> {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Prijava z e-pošto in geslom (največ 5 poskusov/min/IP, S-22)' })
  @ApiOkResponse({ type: AuthResponseDto, description: 'Uspešna prijava.' })
  @ApiBadRequestResponse({ description: 'Neveljavni vhodni podatki (S-08).' })
  @ApiUnauthorizedResponse({ description: 'Napačen e-poštni naslov ali geslo.' })
  @ApiTooManyRequestsResponse({ description: 'Preveč poskusov prijave z tega IP-ja (Retry-After).' })
  login(@Body() dto: CredentialsDto, @Req() request: Request): Promise<AuthResponseDto> {
    const ip = request.ip ?? request.socket.remoteAddress ?? 'neznan';
    return this.authService.login(dto, ip);
  }
}
