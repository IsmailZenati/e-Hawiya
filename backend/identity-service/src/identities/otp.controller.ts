import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Public } from '../common/decorators/public.decorator';
import { OtpService } from './otp.service';

class SendOtpDto {
  @IsString()
  @IsNotEmpty()
  phone: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  cinNumber?: string;
}

class VerifyOtpDto {
  @IsString()
  @IsNotEmpty()
  phone: string;

  @IsString()
  @IsNotEmpty()
  code: string;
}

class SendEmailOtpDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  purpose?: string;
}

class VerifyEmailOtpDto {
  @IsEmail()
  email: string;

  @IsString()
  @IsNotEmpty()
  code: string;

  @IsOptional()
  @IsString()
  purpose?: string;
}

@Controller('otp')
export class OtpController {
  constructor(private readonly otpService: OtpService) {}

  @Post('send')
  @Public()
  @HttpCode(HttpStatus.OK)
  async send(@Body() dto: SendOtpDto) {
    return this.otpService.sendOtp(dto.phone, dto.email, dto.cinNumber);
  }

  @Post('verify')
  @Public()
  @HttpCode(HttpStatus.OK)
  async verify(@Body() dto: VerifyOtpDto) {
    return this.otpService.verifyOtp(dto.phone, dto.code);
  }

  @Post('send-email')
  @Public()
  @HttpCode(HttpStatus.OK)
  async sendEmail(@Body() dto: SendEmailOtpDto) {
    return this.otpService.sendEmailOtp(dto.email, dto.purpose ?? 'pin_change');
  }

  @Post('verify-email')
  @Public()
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body() dto: VerifyEmailOtpDto) {
    return this.otpService.verifyEmailOtp(dto.email, dto.code, dto.purpose ?? 'pin_change');
  }
}

