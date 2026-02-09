import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface OtpEntry {
  code: string;
  phone: string;
  expiresAt: Date;
  attempts: number;
}

@Injectable()
export class OtpService {
  private otpStore: Map<string, OtpEntry> = new Map();
  private readonly otpExpiryMinutes = 10;
  private readonly maxAttempts = 3;
  private readonly rateLimitWindowMs = 60000; // 1 minute
  private readonly rateLimitMaxRequests = 3;
  private requestHistory: Map<string, Date[]> = new Map();

  constructor(private configService: ConfigService) {
    // Cleanup expired OTPs every 5 minutes
    setInterval(() => this.cleanupExpiredOtps(), 5 * 60 * 1000);
  }

  async sendOtp(phone: string): Promise<{ success: boolean; message: string }> {
    // Rate limiting check
    if (!this.checkRateLimit(phone)) {
      return {
        success: false,
        message: 'Too many requests. Please wait before requesting another OTP.',
      };
    }

    // Stub: always use 123456 (per requirements)
    const code = '123456';
    const expiresAt = new Date(Date.now() + this.otpExpiryMinutes * 60 * 1000);

    this.otpStore.set(phone, {
      code,
      phone,
      expiresAt,
      attempts: 0,
    });

    // Record request for rate limiting
    this.recordRequest(phone);

    // In production, this would send SMS via a provider (Twilio, AWS SNS, etc.)
    // For demo/stub: log the OTP
    console.log(`[OTP STUB] OTP for ${phone}: ${code} (expires in ${this.otpExpiryMinutes} minutes)`);

    return {
      success: true,
      message: `OTP sent to ${phone} (stub mode: code is ${code})`,
    };
  }

  async verifyOtp(phone: string, code: string): Promise<{ success: boolean; message: string }> {
    const entry = this.otpStore.get(phone);

    if (!entry) {
      return {
        success: false,
        message: 'No OTP found for this phone number. Please request a new OTP.',
      };
    }

    if (new Date() > entry.expiresAt) {
      this.otpStore.delete(phone);
      return {
        success: false,
        message: 'OTP has expired. Please request a new one.',
      };
    }

    if (entry.attempts >= this.maxAttempts) {
      this.otpStore.delete(phone);
      return {
        success: false,
        message: 'Too many verification attempts. Please request a new OTP.',
      };
    }

    entry.attempts++;

    if (entry.code !== code) {
      return {
        success: false,
        message: `Invalid OTP. ${this.maxAttempts - entry.attempts + 1} attempts remaining.`,
      };
    }

    // Success: remove OTP
    this.otpStore.delete(phone);
    return {
      success: true,
      message: 'Phone number verified successfully.',
    };
  }

  private checkRateLimit(phone: string): boolean {
    const now = new Date();
    const history = this.requestHistory.get(phone) || [];
    const recentRequests = history.filter((date) => now.getTime() - date.getTime() < this.rateLimitWindowMs);

    if (recentRequests.length >= this.rateLimitMaxRequests) {
      return false;
    }

    return true;
  }

  private recordRequest(phone: string): void {
    const history = this.requestHistory.get(phone) || [];
    history.push(new Date());
    // Keep only recent requests
    const now = new Date();
    const filtered = history.filter((date) => now.getTime() - date.getTime() < this.rateLimitWindowMs);
    this.requestHistory.set(phone, filtered);
  }

  private cleanupExpiredOtps(): void {
    const now = new Date();
    for (const [phone, entry] of this.otpStore.entries()) {
      if (now > entry.expiresAt) {
        this.otpStore.delete(phone);
      }
    }
  }
}
