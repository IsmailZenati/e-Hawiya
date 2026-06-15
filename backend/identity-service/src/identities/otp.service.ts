import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import * as crypto from 'crypto';
import axios from 'axios';
import { Otp, OtpDocument } from './schemas/otp.schema';
import { Identity, IdentityDocument } from './schemas/identity.schema';
import { MailService } from '../mail/mail.service';

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    @InjectModel(Otp.name) private otpModel: Model<OtpDocument>,
    @InjectModel(Identity.name) private identityModel: Model<IdentityDocument>,
    private mailService: MailService,
    private configService: ConfigService,
  ) {}

  private hashOtp(code: string): string {
    return crypto.createHash('sha256').update(code).digest('hex');
  }

  private generateCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  private isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  }

  private getExpiryDate(): Date {
    const ttlSeconds = Number(this.configService.get<string>('OTP_EXPIRY_SECONDS', '300'));
    return new Date(Date.now() + ttlSeconds * 1000);
  }

  private async resolveEmail(
    phone: string,
    email?: string,
    cinNumber?: string,
  ): Promise<string> {
    const direct = email?.trim().toLowerCase();
    if (direct) {
      if (!this.isValidEmail(direct)) {
        throw new BadRequestException('Invalid email address.');
      }
      return direct;
    }

    const cin = cinNumber?.trim();
    if (cin) {
      const identity = await this.identityModel.findOne({ cinNumber: cin }).exec();
      const fromIdentity = identity?.email?.trim().toLowerCase();
      if (fromIdentity && this.isValidEmail(fromIdentity)) {
        return fromIdentity;
      }
    }

    throw new BadRequestException(
      'Email is required to send a verification code. Provide email or a CIN linked to an existing application.',
    );
  }

  private async sendSms(phone: string, text: string): Promise<void> {
    const provider = this.configService.get<string>('SMS_PROVIDER', 'email');
    if (provider === 'stub' || provider === 'mocksms' || provider === 'email') {
      this.logger.log(`[OTP] SMS skipped (provider=${provider}) to ${phone}`);
      return;
    }

    if (provider !== 'infobip') {
      throw new InternalServerErrorException(`Unsupported SMS_PROVIDER: ${provider}`);
    }

    const apiKey = this.configService.get<string>('INFOBIP_API_KEY');
    const baseUrl = this.configService.get<string>('INFOBIP_BASE_URL');
    const sender = this.configService.get<string>('INFOBIP_SENDER', 'EHAWIYA');

    if (!apiKey || !baseUrl) {
      throw new InternalServerErrorException(
        'Infobip is not configured (missing INFOBIP_API_KEY / INFOBIP_BASE_URL)',
      );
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
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number; data?: unknown } })?.response?.status;
      const data = (err as { response?: { data?: unknown } })?.response?.data;
      this.logger.error(`[Infobip] Failed to send SMS status=${status} data=${JSON.stringify(data)}`);
      throw new InternalServerErrorException(
        `Infobip send failed${status ? ` (${status})` : ''}. Check INFOBIP_* env vars.`,
      );
    }
  }

  async sendOtp(phone: string, email?: string, cinNumber?: string) {
    if (!phone?.trim()) {
      throw new BadRequestException('Phone number is required');
    }

    const trimmedPhone = phone.trim();
    const delivery = (this.configService.get<string>('OTP_DELIVERY', 'email') || 'email').toLowerCase();
    const toEmail = await this.resolveEmail(trimmedPhone, email, cinNumber);
    const code = this.generateCode();
    const otpHash = this.hashOtp(code);
    const expiresAt = this.getExpiryDate();
    const ttlSeconds = Number(this.configService.get<string>('OTP_EXPIRY_SECONDS', '300'));

    await this.otpModel.deleteMany({ phone: trimmedPhone });

    await this.otpModel.create({
      phone: trimmedPhone,
      otpHash,
      expiresAt,
      verified: false,
    });

    const smsText = `Your e-Hawiya verification code is ${code}. It expires in ${ttlSeconds} seconds.`;

    if (delivery === 'sms') {
      await this.sendSms(trimmedPhone, smsText);
      return {
        success: true,
        message: 'Verification code sent by SMS.',
        expiresIn: ttlSeconds,
      };
    }

    if (delivery === 'console') {
      this.logger.warn(
        `[OTP] Dev log — code for ${toEmail} (phone ${trimmedPhone}): ${code} (expires in ${ttlSeconds}s)`,
      );
      return {
        success: true,
        message: `Verification code logged on server for ${toEmail} (OTP_DELIVERY=console). Check identity-service logs.`,
        expiresIn: ttlSeconds,
      };
    }

    const sent = await this.mailService.sendOtpEmail({
      to: toEmail,
      code,
      expiresInSeconds: ttlSeconds,
    });

    if (!sent) {
      this.logger.warn(
        `[OTP] SMTP not configured — code for ${toEmail} (phone ${trimmedPhone}): ${code}`,
      );
      throw new InternalServerErrorException(
        'Could not send verification email. Configure SMTP_HOST, SMTP_USER, and SMTP_PASS in identity-service .env (any SMTP provider).',
      );
    }

    const logCode = String(this.configService.get<string>('OTP_LOG_CODE', '')).toLowerCase() === 'true';
    if (logCode) {
      this.logger.warn(
        `[OTP] Dev log — code for ${toEmail} (phone ${trimmedPhone}): ${code} (expires in ${ttlSeconds}s)`,
      );
    }

    return {
      success: true,
      message: `Verification code sent to ${toEmail}. Check your inbox (and spam folder).`,
      expiresIn: ttlSeconds,
    };
  }

  async verifyOtp(phone: string, code: string) {
    if (!phone || !code) {
      throw new BadRequestException('Phone and code are required');
    }

    const trimmedPhone = phone.trim();
    const now = new Date();

    const latest = await this.otpModel.findOne({ phone: trimmedPhone }).sort({ createdAt: -1 }).exec();

    if (!latest) {
      return {
        success: false,
        message: 'No verification code found for this phone. Please request a new one.',
      };
    }

    if (latest.verified) {
      return {
        success: false,
        message: 'This code has already been used. Please request a new one.',
      };
    }

    if (now > latest.expiresAt) {
      return {
        success: false,
        message: 'Code expired. Please request a new one.',
      };
    }

    const incomingHash = this.hashOtp(code.trim());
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

  async sendEmailOtp(email: string, purpose = 'pin_change') {
    const trimmedEmail = email?.trim().toLowerCase();
    if (!trimmedEmail || !this.isValidEmail(trimmedEmail)) {
      throw new BadRequestException('Valid email is required');
    }

    const delivery = (this.configService.get<string>('OTP_DELIVERY', 'email') || 'email').toLowerCase();
    const code = this.generateCode();
    const otpHash = this.hashOtp(code);
    const expiresAt = this.getExpiryDate();
    const ttlSeconds = Number(this.configService.get<string>('OTP_EXPIRY_SECONDS', '300'));

    await this.otpModel.deleteMany({ email: trimmedEmail, purpose });

    await this.otpModel.create({
      email: trimmedEmail,
      purpose,
      otpHash,
      expiresAt,
      verified: false,
    });

    const subject =
      purpose === 'pin_change'
        ? 'e-Hawiya — Confirm your PIN change'
        : 'e-Hawiya — Your verification code';
    const intro =
      purpose === 'pin_change'
        ? 'Enter this code to confirm your official PIN change:'
        : 'Your e-Hawiya verification code is:';

    if (delivery === 'console') {
      this.logger.warn(
        `[OTP] Dev log — email code for ${trimmedEmail} (${purpose}): ${code} (expires in ${ttlSeconds}s)`,
      );
      return {
        success: true,
        message: `Verification code logged on server for ${trimmedEmail} (OTP_DELIVERY=console).`,
        expiresIn: ttlSeconds,
      };
    }

    const sent = await this.mailService.sendOtpEmail({
      to: trimmedEmail,
      code,
      expiresInSeconds: ttlSeconds,
      subject,
      intro,
    });

    if (!sent) {
      this.logger.warn(`[OTP] SMTP not configured — email code for ${trimmedEmail}: ${code}`);
      throw new InternalServerErrorException(
        'Could not send verification email. Configure SMTP in identity-service .env.',
      );
    }

    const logCode = String(this.configService.get<string>('OTP_LOG_CODE', '')).toLowerCase() === 'true';
    if (logCode) {
      this.logger.warn(
        `[OTP] Dev log — email code for ${trimmedEmail} (${purpose}): ${code} (expires in ${ttlSeconds}s)`,
      );
    }

    return {
      success: true,
      message: `Verification code sent to ${trimmedEmail}. Check your inbox (and spam folder).`,
      expiresIn: ttlSeconds,
    };
  }

  async verifyEmailOtp(email: string, code: string, purpose = 'pin_change') {
    const trimmedEmail = email?.trim().toLowerCase();
    if (!trimmedEmail || !code) {
      throw new BadRequestException('Email and code are required');
    }

    const now = new Date();
    const latest = await this.otpModel
      .findOne({ email: trimmedEmail, purpose })
      .sort({ createdAt: -1 })
      .exec();

    if (!latest) {
      return {
        success: false,
        message: 'No verification code found for this email. Please request a new one.',
      };
    }

    if (latest.verified) {
      return {
        success: false,
        message: 'This code has already been used. Please request a new one.',
      };
    }

    if (now > latest.expiresAt) {
      return {
        success: false,
        message: 'Code expired. Please request a new one.',
      };
    }

    const incomingHash = this.hashOtp(code.trim());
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
      message: 'Email verified successfully.',
    };
  }
}
