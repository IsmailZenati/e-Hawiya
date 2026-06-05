import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { IdentityStatus } from '../identities/schemas/identity.schema';

@Injectable()
export class MailService implements OnModuleInit {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const transport = this.createTransport();
    if (!transport) {
      this.logger.warn(
        'Applicant emails are OFF — set SMTP_HOST, SMTP_USER, and SMTP_PASS in backend/identity-service/.env (see sample.env)',
      );
      return;
    }
    try {
      await transport.verify();
      this.logger.log('SMTP connection verified — applicant notification emails enabled');
    } catch (e) {
      this.logger.error(
        `SMTP verification failed (emails will not send): ${(e as Error).message}. Check SMTP_* values and use a Gmail App Password if using Google.`,
      );
    }
  }

  private createTransport(): nodemailer.Transporter | null {
    const host = this.config.get<string>('SMTP_HOST')?.trim();
    if (!host) {
      return null;
    }
    const port = Number(this.config.get<string>('SMTP_PORT')?.trim() || '587');
    const secure = String(this.config.get<string>('SMTP_SECURE') ?? '').toLowerCase() === 'true';
    const user = this.config.get<string>('SMTP_USER')?.trim();
    const pass = this.config.get<string>('SMTP_PASS') ?? '';

    return nodemailer.createTransport({
      host,
      port,
      secure,
      auth: user ? { user, pass } : undefined,
      // STARTTLS on port 587 (Gmail, Outlook, etc.)
      ...(port === 587 && !secure ? { requireTLS: true as const } : {}),
    });
  }

  private async send(to: string, subject: string, text: string): Promise<boolean> {
    const transport = this.createTransport();
    if (!transport) {
      this.logger.warn(`SMTP_HOST not set; skipped email to ${to}: ${subject}`);
      return false;
    }
    const from =
      this.config.get<string>('SMTP_FROM')?.trim() ||
      this.config.get<string>('SMTP_USER')?.trim() ||
      'noreply@localhost';
    try {
      await transport.sendMail({ from, to, subject, text });
      this.logger.log(`Email sent to ${to}: ${subject}`);
      return true;
    } catch (e) {
      this.logger.error(`Failed to send email to ${to} (${subject}): ${(e as Error).message}`);
      return false;
    }
  }

  /** Right after identity is created (status PENDING). */
  async sendApplicationPendingEmail(params: {
    to: string;
    cinNumber: string;
    variant: 'new' | 'updated';
  }): Promise<void> {
    const subject =
      params.variant === 'new'
        ? 'e-Hawiya — We received your Mobile ID request (pending)'
        : 'e-Hawiya — Your Mobile ID request is pending';
    const body =
      params.variant === 'new'
        ? [
            'Hello,',
            '',
            'We have received your Mobile ID verification request.',
            `Reference (national ID): ${params.cinNumber}`,
            '',
            'Your application is pending review. You will receive another email when it is approved, sent for manual review, or declined.',
            '',
            '— e-Hawiya',
          ].join('\n')
        : [
            'Hello,',
            '',
            'Your Mobile ID verification request status is now PENDING.',
            `Reference (national ID): ${params.cinNumber}`,
            '',
            'You will receive another email when the status changes again.',
            '',
            '— e-Hawiya',
          ].join('\n');
    await this.send(params.to, subject, body);
  }

  /** When a case moves into the operator manual-review queue. */
  async sendManualReviewEmail(params: {
    to: string;
    cinNumber: string;
    previousStatus: IdentityStatus;
  }): Promise<void> {
    const subject = 'e-Hawiya — Your request is under manual review';
    const text = [
      'Hello,',
      '',
      'Your Mobile ID verification request requires manual review by our team.',
      `Reference (national ID): ${params.cinNumber}`,
      `Previous status: ${params.previousStatus}`,
      '',
      'You will receive another email when a decision is made.',
      '',
      '— e-Hawiya',
    ].join('\n');
    await this.send(params.to, subject, text);
  }

  async sendIdentityDecisionEmail(params: {
    to: string;
    cinNumber: string;
    newStatus: IdentityStatus;
    previousStatus: IdentityStatus;
    reason?: string;
  }): Promise<void> {
    const { newStatus, previousStatus, cinNumber, reason, to } = params;
    const subject = `e-Hawiya — ${this.subjectLine(newStatus)}`;
    const text = this.buildBody({ newStatus, previousStatus, cinNumber, reason });
    await this.send(to, subject, text);
  }

  private subjectLine(status: IdentityStatus): string {
    switch (status) {
      case IdentityStatus.AUTO_APPROVED:
      case IdentityStatus.APPROVED_AFTER_REVIEW:
        return 'Your identity request was approved';
      case IdentityStatus.AUTO_REJECTED:
      case IdentityStatus.REJECTED_AFTER_REVIEW:
        return 'Update on your identity request';
      default:
        return 'Your identity request was updated';
    }
  }

  private buildBody(p: {
    newStatus: IdentityStatus;
    previousStatus: IdentityStatus;
    cinNumber: string;
    reason?: string;
  }): string {
    const lines = [
      'Hello,',
      '',
      `Your Mobile ID verification (national ID reference: ${p.cinNumber}) has a new status.`,
      `Previous status: ${p.previousStatus}`,
      `Current status: ${p.newStatus}`,
    ];
    if (p.reason) {
      lines.push('', `Note from reviewer: ${p.reason}`);
    }
    lines.push(
      '',
      'If you did not submit this request, you can ignore this message or contact support.',
      '',
      '— e-Hawiya',
    );
    return lines.join('\n');
  }
}
