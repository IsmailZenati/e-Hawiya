import { Controller, Post, Body, HttpCode, HttpStatus, Req, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { TokenResponseDto } from './dto/token-response.dto';
import { FollowUpRegisterDto } from './dto/followup-register.dto';
import { FollowUpLoginDto } from './dto/followup-login.dto';
import { OfficialLoginDto } from './dto/official-login.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() registerDto: RegisterDto): Promise<TokenResponseDto> {
    return this.authService.register(registerDto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto): Promise<TokenResponseDto> {
    return this.authService.login(loginDto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Body('refreshToken') refreshToken: string): Promise<TokenResponseDto> {
    return this.authService.refreshToken(refreshToken);
  }

  // Mobile ID follow-up (CIN + phone + OTP)
  @Post('followup/register')
  @HttpCode(HttpStatus.CREATED)
  async followUpRegister(@Body() dto: FollowUpRegisterDto) {
    return this.authService.followUpRegister(dto.cinNumber, dto.phone);
  }

  @Post('followup/login')
  @HttpCode(HttpStatus.OK)
  async followUpLogin(@Body() dto: FollowUpLoginDto) {
    return this.authService.followUpLogin(dto.cinNumber, dto.phone, dto.code);
  }

  // Official login (Digital Identifier + PIN)
  @Post('official/login')
  @HttpCode(HttpStatus.OK)
  async officialLogin(@Body() dto: OfficialLoginDto) {
    return this.authService.officialLogin(dto.digitalIdentifier, dto.pin);
  }

  @Post('official/issue-pin')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async issuePin(@Req() req: any) {
    const userId = req.user?.userId;
    return this.authService.issueOfficialPin(userId);
  }
}
