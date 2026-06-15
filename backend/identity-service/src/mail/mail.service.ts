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
        `SMTP verification failed (emails will not send): ${(e as Error).message}. Check SMTP_* host, user, and password for your mail provider.`,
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

  private normalizeRecipient(raw: string): string | null {
    const trimmed = raw.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      this.logger.error(`Invalid recipient email (must include @domain): "${raw}"`);
      return null;
    }
    return trimmed;
  }

  private async send(to: string, subject: string, text: string): Promise<boolean> {
    const transport = this.createTransport();
    if (!transport) {
      this.logger.warn(`SMTP_HOST not set; skipped email to ${to}: ${subject}`);
      return false;
    }
    const recipient = this.normalizeRecipient(to);
    if (!recipient) {
      return false;
    }
    const from =
      this.config.get<string>('SMTP_FROM')?.trim().replace(/^["']|["']$/g, '') ||
      this.config.get<string>('SMTP_USER')?.trim() ||
      'noreply@localhost';
    const smtpUser = this.config.get<string>('SMTP_USER')?.trim() || from;
    const envelopeFrom = smtpUser.includes('@') ? smtpUser : from;
    try {
      const info = await transport.sendMail({
        from,
        to: recipient,
        subject,
        text,
        envelope: {
          from: envelopeFrom,
          to: recipient,
        },
      });
      const messageId = info.messageId ?? 'unknown';
      const accepted = Array.isArray(info.accepted) ? info.accepted.join(', ') : recipient;
      const envelopeTo = info.envelope?.to;
      const envelopeToStr = Array.isArray(envelopeTo) ? envelopeTo.join(', ') : envelopeTo ?? recipient;
      const rejected = Array.isArray(info.rejected) && info.rejected.length > 0
        ? info.rejected.join(', ')
        : null;
      this.logger.log(
        `Email accepted by SMTP: ${subject} → envelope.to=[${envelopeToStr}] (messageId=${messageId}, accepted=[${accepted}]${rejected ? `, rejected=[${rejected}]` : ''})`,
      );
      if (rejected) {
        this.logger.warn(`SMTP rejected recipient(s): ${rejected}`);
        return false;
      }
      return true;
    } catch (e) {
      this.logger.error(`Failed to send email to ${recipient} (${subject}): ${(e as Error).message}`);
      return false;
    }
  }

  /** One-time verification code (phone verification step). */
  async sendOtpEmail(params: {
    to: string;
    code: string;
    expiresInSeconds: number;
    subject?: string;
    intro?: string;
  }): Promise<boolean> {
    const mins = Math.max(1, Math.ceil(params.expiresInSeconds / 60));
    const subject = params.subject ?? 'e-Hawiya — Your verification code';
    const intro =
      params.intro ??
      'Your e-Hawiya verification code is:';
    const text = [
      'Hello,',
      '',
      `Recipient: ${params.to}`,
      '',
      intro,
      '',
      `    ${params.code}`,
      '',
      `This code expires in ${mins} minute${mins === 1 ? '' : 's'}.`,
      'If you did not request this code, you can ignore this email.',
      '',
      '— e-Hawiya',
    ].join('\n');
    return this.send(params.to, subject, text);
  }

  async sendOfficialCredentialsEmail(params: {
    to: string;
    cinNumber: string;
    digitalIdentifier: string;
    pin?: string;
    variant: 'approval' | 'pin_reset';
  }): Promise<boolean> {
    const subject =
      params.variant === 'pin_reset'
        ? 'e-Hawiya — Your Digital Identifier and new PIN'
        : 'e-Hawiya — Your digital identifier is ready';
    const lines = [
      'Hello,',
      '',
      params.variant === 'pin_reset'
        ? 'You requested a reminder of your official sign-in credentials. Your Digital Identifier and a new PIN are below.'
        : 'Your Mobile ID verification request has been approved.',
      '',
      `Reference (national ID): ${params.cinNumber}`,
      '',
      'Your Digital Identifier (for official sign-in):',
      '',
      `    ${params.digitalIdentifier}`,
      '',
    ];
    if (params.pin) {
      lines.push(
        'Your official PIN:',
        '',
        `    ${params.pin}`,
        '',
        'Save this PIN securely. Do not share it with anyone.',
        '',
      );
    } else {
      lines.push(
        'Your official PIN was already issued. Use “Forgot PIN or ID?” on the sign-in page if you need a new one.',
        '',
      );
    }
    lines.push(
      'Sign in at e-Hawiya using Official sign-in with your Digital Identifier and PIN.',
      '',
      '— e-Hawiya',
    );
    return this.send(params.to, subject, lines.join('\n'));
  }

  async sendDeletionRequestEmail(params: {
    to: string;
    cinNumber: string;
    reason: string;
    message?: string;
  }): Promise<boolean> {
    const subject = 'e-Hawiya — Account deletion request received';
    const lines = [
      'Hello,',
      '',
      'We have received your request to delete your Mobile ID account.',
      `Reference (national ID): ${params.cinNumber}`,
      '',
      `Reason: ${params.reason}`,
    ];
    if (params.message?.trim()) {
      lines.push('', `Your message: ${params.message.trim()}`);
    }
    lines.push(
      '',
      'Our team will review your request. You will receive another email when it is processed.',
      'Until then, your account remains active.',
      '',
      'If you did not submit this request, contact support immediately.',
      '',
      '— e-Hawiya',
    );
    return this.send(params.to, subject, lines.join('\n'));
  }

  async sendDeletionApprovedEmail(params: {
    to: string;
    cinNumber: string;
    reason: string;
  }): Promise<boolean> {
    const subject = 'e-Hawiya — Your account deletion request was approved';
    const lines = [
      'Hello,',
      '',
      'Your request to delete your Mobile ID account has been approved.',
      `Reference (national ID): ${params.cinNumber}`,
      '',
      `Original reason: ${params.reason}`,
      '',
      'Your Mobile ID record and official sign-in credentials have been removed from e-Hawiya.',
      'If you need a digital identity again in the future, you may submit a new verification request.',
      '',
      '— e-Hawiya',
    ];
    return this.send(params.to, subject, lines.join('\n'));
  }

  async sendDeletionDeniedEmail(params: { to: string; cinNumber: string }): Promise<boolean> {
    const subject = 'e-Hawiya — Update on your account deletion request';
    const lines = [
      'Hello,',
      '',
      'After review, we are unable to process your account deletion request at this time.',
      `Reference (national ID): ${params.cinNumber}`,
      '',
      'Your Mobile ID account remains active. You may contact support if you have questions.',
      '',
      '— e-Hawiya',
    ];
    return this.send(params.to, subject, lines.join('\n'));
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
