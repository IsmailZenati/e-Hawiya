import { HttpException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  private identityBase(): string {
    return (this.configService.get<string>('IDENTITY_SERVICE_URL', 'http://localhost:3001') || '').replace(
      /\/$/,
      '',
    );
  }

  async sendOtp(
    phone: string,
    email?: string,
    cinNumber?: string,
  ): Promise<{ success: boolean; message: string; expiresIn?: number }> {
    const url = `${this.identityBase()}/otp/send`;
    try {
      const { data } = await firstValueFrom(
        this.httpService.post(url, { phone, email, cinNumber }, { timeout: 15000 }),
      );
      return data;
    } catch (err: unknown) {
      const res = (err as { response?: { status?: number; data?: unknown } })?.response;
      if (res?.status) {
        throw new HttpException(res.data ?? 'OTP send failed', res.status);
      }
      this.logger.error(`OTP send proxy failed: ${(err as Error).message}`);
      throw new ServiceUnavailableException(
        'Identity service is unavailable. Cannot send verification code.',
      );
    }
  }

  async verifyOtp(phone: string, code: string): Promise<{ success: boolean; message: string }> {
    const url = `${this.identityBase()}/otp/verify`;
    try {
      const { data } = await firstValueFrom(
        this.httpService.post(url, { phone, code }, { timeout: 10000 }),
      );
      return data;
    } catch (err: unknown) {
      this.logger.error(`OTP verify proxy failed: ${(err as Error).message}`);
      throw new ServiceUnavailableException('Identity service is unavailable. Cannot verify code.');
    }
  }

  async sendEmailOtp(
    email: string,
    purpose = 'pin_change',
  ): Promise<{ success: boolean; message: string; expiresIn?: number }> {
    const url = `${this.identityBase()}/otp/send-email`;
    try {
      const { data } = await firstValueFrom(
        this.httpService.post(url, { email, purpose }, { timeout: 15000 }),
      );
      return data;
    } catch (err: unknown) {
      const res = (err as { response?: { status?: number; data?: unknown } })?.response;
      if (res?.status) {
        throw new HttpException(res.data ?? 'OTP send failed', res.status);
      }
      this.logger.error(`Email OTP send proxy failed: ${(err as Error).message}`);
      throw new ServiceUnavailableException(
        'Identity service is unavailable. Cannot send verification code.',
      );
    }
  }

  async verifyEmailOtp(
    email: string,
    code: string,
    purpose = 'pin_change',
  ): Promise<{ success: boolean; message: string }> {
    const url = `${this.identityBase()}/otp/verify-email`;
    try {
      const { data } = await firstValueFrom(
        this.httpService.post(url, { email, code, purpose }, { timeout: 10000 }),
      );
      return data;
    } catch (err: unknown) {
      this.logger.error(`Email OTP verify proxy failed: ${(err as Error).message}`);
      throw new ServiceUnavailableException('Identity service is unavailable. Cannot verify code.');
    }
  }
}
