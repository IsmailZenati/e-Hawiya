import { Injectable, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import * as crypto from 'crypto';
import axios from 'axios';
import { Otp, OtpDocument } from './schemas/otp.schema';

@Injectable()
export class OtpService {
  constructor(
    @InjectModel(Otp.name) private otpModel: Model<OtpDocument>,
    private configService: ConfigService,
  ) {}

  private hashOtp(code: string): string {
    return crypto.createHash('sha256').update(code).digest('hex');
  }

  private getExpiryDate(): Date {
    const ttlSeconds = Number(this.configService.get<string>('OTP_EXPIRY_SECONDS', '60'));
    return new Date(Date.now() + ttlSeconds * 1000);
  }

  private async sendSms(phone: string, text: string): Promise<void> {
    const provider = this.configService.get<string>('SMS_PROVIDER', 'stub');
    if (provider === 'stub' || provider === 'mocksms') {
      // Development / mock mode: log message and return
      console.log(`[OTP DEV:${provider}] SMS to ${phone}: ${text}`);
      return;
    }

    // Default: Infobip
    if (provider !== 'infobip') {
      throw new InternalServerErrorException(`Unsupported SMS_PROVIDER: ${provider}`);
    }

    const apiKey = this.configService.get<string>('INFOBIP_API_KEY');
    const baseUrl = this.configService.get<string>('INFOBIP_BASE_URL');
    const sender = this.configService.get<string>('INFOBIP_SENDER', 'EHAWIYA');

    if (!apiKey || !baseUrl) {
      throw new InternalServerErrorException('Infobip is not configured (missing INFOBIP_API_KEY / INFOBIP_BASE_URL)');
    }

    const url = `https://${baseUrl}/sms/2/text/advanced`;
    const payload = {
      messages: [
        {
          from: sender,
          destinations: [{ to: phone }],
          text,
        },
      ],
    };

    try {
      await axios.post(url, payload, {
        headers: {
          Authorization: `App ${apiKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        timeout: 5000,
      });
    } catch (err: any) {
      const status = err?.response?.status;
      const data = err?.response?.data;
      console.error('[Infobip] Failed to send SMS', { status, data });
      throw new InternalServerErrorException(
        `Infobip send failed${status ? ` (${status})` : ''}. Check INFOBIP_* env vars and sender permissions.`,
      );
    }
  }

  async sendOtp(phone: string) {
    if (!phone) {
      throw new BadRequestException('Phone number is required');
    }

    const trimmedPhone = phone.trim();
    const provider = this.configService.get<string>('SMS_PROVIDER', 'stub');

    // In non-production modes we use a fixed demo code so it always works for testing
    const code =
      provider === 'infobip'
        ? Math.floor(100000 + Math.random() * 900000).toString()
        : '123456';
    const otpHash = this.hashOtp(code);
    const expiresAt = this.getExpiryDate();

    // Remove any previous OTPs for this phone
    await this.otpModel.deleteMany({ phone: trimmedPhone });

    await this.otpModel.create({
      phone: trimmedPhone,
      otpHash,
      expiresAt,
      verified: false,
    });

    const ttlSeconds = Number(this.configService.get<string>('OTP_EXPIRY_SECONDS', '60'));
    const message = `Your e-Hawiya verification code is ${code}. It expires in ${ttlSeconds} seconds.`;

    await this.sendSms(trimmedPhone, message);

    if (provider !== 'infobip') {
      return {
        success: true,
        message: 'OTP not sent by real SMS (development mode). Use demo code 123456.',
        expiresIn: ttlSeconds,
      };
    }

    return {
      success: true,
      message: 'OTP sent successfully',
      expiresIn: ttlSeconds,
    };
  }

  async verifyOtp(phone: string, code: string) {
    if (!phone || !code) {
      throw new BadRequestException('Phone and code are required');
    }

    const trimmedPhone = phone.trim();
    const now = new Date();

    const latest = await this.otpModel
      .findOne({ phone: trimmedPhone })
      .sort({ createdAt: -1 })
      .exec();

    if (!latest) {
      return {
        success: false,
        message: 'No OTP found for this phone. Please request a new code.',
      };
    }

    if (latest.verified) {
      return {
        success: false,
        message: 'This OTP has already been used. Please request a new code.',
      };
    }

    if (now > latest.expiresAt) {
      return {
        success: false,
        message: 'Code expired. Please request a new one.',
      };
    }

    const incomingHash = this.hashOtp(code);
    if (incomingHash !== latest.otpHash) {
      return {
        success: false,
        message: 'Incorrect code. Please check and try again.',
      };
    }

    latest.verified = true;
    await latest.save();

    return {
      success: true,
      message: 'Phone number verified successfully.',
    };
  }
}

