import { Controller, Post, Body, HttpCode, HttpStatus, Req, UseGuards, Get, Headers, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { TokenResponseDto } from './dto/token-response.dto';
import { FollowUpRegisterDto } from './dto/followup-register.dto';
import { FollowUpLoginDto } from './dto/followup-login.dto';
import { OfficialLoginDto } from './dto/official-login.dto';
import { ForgotOfficialPinDto } from './dto/forgot-official-pin.dto';
import { ChangeOfficialPinDto } from './dto/change-official-pin.dto';
import { AccountDeletionRequestDto } from './dto/account-deletion-request.dto';
import { IdentityApprovedInternalDto } from './dto/identity-approved-internal.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Public } from '../common/decorators/public.decorator';
import { ConfigService } from '@nestjs/config';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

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

  @Get('account/summary')
  @UseGuards(JwtAuthGuard)
  async accountSummary(@Req() req: any) {
    return this.authService.getAccountSummary(req.user?.userId);
  }

  @Post('account/deletion-request')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async requestAccountDeletion(@Req() req: any, @Body() dto: AccountDeletionRequestDto) {
    return this.authService.requestAccountDeletion(
      req.user?.userId,
      dto.reasonPreset,
      dto.message,
    );
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@Req() req: any) {
    return this.authService.getProfile(req.user?.userId);
  }

  @Post('official/forgot-pin')
  @Public()
  @HttpCode(HttpStatus.OK)
  async forgotPin(@Body() dto: ForgotOfficialPinDto) {
    return this.authService.forgotOfficialPin(dto.email);
  }

  @Post('official/pin-change/request-otp')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async requestPinChangeOtp(@Req() req: any) {
    return this.authService.requestPinChangeOtp(req.user?.userId);
  }

  @Post('official/pin-change/confirm')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async changePin(@Req() req: any, @Body() dto: ChangeOfficialPinDto) {
    return this.authService.changeOfficialPin(req.user?.userId, dto.code, dto.newPin);
  }

  @Post('internal/identity-approved')
  @Public()
  @HttpCode(HttpStatus.OK)
  async identityApproved(
    @Body() dto: IdentityApprovedInternalDto,
    @Headers('x-internal-secret') secret?: string,
  ) {
    const expected = this.configService.get<string>('INTERNAL_API_SECRET')?.trim();
    if (!expected || secret !== expected) {
      throw new UnauthorizedException('Invalid internal API secret');
    }
    return this.authService.handleIdentityApproved(dto.cinNumber);
  }
}
