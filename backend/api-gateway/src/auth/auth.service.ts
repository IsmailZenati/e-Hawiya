import { BadRequestException, ConflictException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import * as bcrypt from 'bcrypt';
import { OAuth2Client } from 'google-auth-library';
import { UsersService } from '../users/users.service';
import { OtpService } from '../otp/otp.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { TokenResponseDto } from './dto/token-response.dto';
import { User, UserRole, UserDocument } from '../users/schemas/user.schema';
import { buildAccountDeletionReason } from './account-deletion-reasons';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private googleClient: OAuth2Client | null = null;

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private httpService: HttpService,
    private otpService: OtpService,
  ) {
    // Initialize Google OAuth client if client ID is configured
    const googleClientId = this.configService.get<string>('GOOGLE_CLIENT_ID');
    if (googleClientId) {
      this.googleClient = new OAuth2Client(googleClientId);
    }
  }

  private identityBase(): string {
    return (this.configService.get<string>('IDENTITY_SERVICE_URL', 'http://localhost:3001') || '').replace(
      /\/$/,
      '',
    );
  }

  private internalSecret(): string | undefined {
    return this.configService.get<string>('INTERNAL_API_SECRET')?.trim();
  }

  private generatePin(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  private async hashPin(pin: string): Promise<string> {
    return bcrypt.hash(pin, Number(this.configService.get('BCRYPT_ROUNDS', 10)));
  }

  /** Sets hashed PIN and stores last-issued value for admin support (demo). */
  private async assignOfficialPin(user: UserDocument, pin?: string): Promise<string> {
    const nextPin = pin ?? this.generatePin();
    (user as any).pinHash = await this.hashPin(nextPin);
    (user as any).officialPinLastIssued = nextPin;
    await user.save();
    return nextPin;
  }

  private async ensureDigitalIdentifier(user: UserDocument): Promise<string> {
    let digitalIdentifier = (user as any).digitalIdentifier as string | undefined;
    if (!digitalIdentifier) {
      digitalIdentifier = await this.generateUniqueDigitalIdentifier();
      (user as any).digitalIdentifier = digitalIdentifier;
      await user.save();
    }
    return digitalIdentifier;
  }

  private async getApplicantEmailForUser(user: UserDocument): Promise<string | null> {
    const cin = String((user as any).cinNumber ?? '').trim();
    if (!cin) return null;
    try {
      const response = await firstValueFrom(
        this.httpService.get(`${this.identityBase()}/identities/by-cin/${encodeURIComponent(cin)}`, {
          timeout: 7000,
        }),
      );
      const email = response.data?.identity?.email as string | undefined;
      return email?.trim().toLowerCase() ?? null;
    } catch {
      return null;
    }
  }

  private async sendOfficialCredentialsEmail(params: {
    to: string;
    cinNumber: string;
    digitalIdentifier: string;
    pin?: string;
    variant: 'approval' | 'pin_reset';
  }): Promise<void> {
    const secret = this.internalSecret();
    if (!secret) {
      this.logger.warn('INTERNAL_API_SECRET not set — skipping official credentials email');
      return;
    }
    try {
      await firstValueFrom(
        this.httpService.post(
          `${this.identityBase()}/notifications/official-credentials`,
          params,
          {
            headers: { 'x-internal-secret': secret },
            timeout: 15000,
          },
        ),
      );
    } catch (err) {
      this.logger.error(`Failed to send official credentials email: ${(err as Error).message}`);
    }
  }

  private async getIdentityByCin(cinNumber: string): Promise<Record<string, unknown> | null> {
    try {
      const response = await firstValueFrom(
        this.httpService.get(
          `${this.identityBase()}/identities/by-cin/${encodeURIComponent(cinNumber)}`,
          { timeout: 7000 },
        ),
      );
      if (!response.data?.exists) return null;
      return response.data.identity as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  private verificationBlockedStatuses(): string[] {
    return ['AUTO_APPROVED', 'APPROVED_AFTER_REVIEW', 'MANUAL_REVIEW'];
  }

  async getAccountSummary(userId: string) {
    const profile = await this.getProfile(userId);
    const cin = profile.cinNumber?.trim();
    if (!cin) {
      return {
        ...profile,
        hasIdentity: false,
        blocksVerification: false,
        identityStatus: null,
        identityId: null,
        deletionRequestPending: false,
      };
    }

    const identity = await this.getIdentityByCin(cin);
    if (!identity) {
      return {
        ...profile,
        hasIdentity: false,
        blocksVerification: false,
        identityStatus: null,
        identityId: null,
        deletionRequestPending: false,
      };
    }

    const status = String(identity.status ?? '');
    const deletionRequest = identity.deletionRequest as
      | { status?: string }
      | undefined;

    return {
      ...profile,
      hasIdentity: true,
      identityId: String(identity.id ?? identity._id ?? ''),
      identityStatus: status,
      blocksVerification: this.verificationBlockedStatuses().includes(status.toUpperCase()),
      deletionRequestPending: deletionRequest?.status === 'PENDING',
      identity: {
        firstName: identity.firstName,
        lastName: identity.lastName,
        dob: identity.dob,
        cinNumber: identity.cinNumber,
        email: identity.email,
        decision: identity.decision,
      },
    };
  }

  async requestAccountDeletion(
    userId: string,
    reasonPreset: string,
    message?: string,
  ): Promise<{ success: boolean; message: string }> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    const cin = String((user as any).cinNumber ?? '').trim();
    if (!cin) {
      throw new BadRequestException('No identity application linked to this account.');
    }

    let reason: string;
    try {
      reason = buildAccountDeletionReason(reasonPreset, message);
    } catch {
      throw new BadRequestException('Invalid deletion reason. Select a reason and add details if required.');
    }

    const identity = await this.getIdentityByCin(cin);
    if (!identity) {
      throw new BadRequestException('No identity application found for this account.');
    }

    const identityId = String(identity.id ?? identity._id ?? '');
    const secret = this.internalSecret();
    if (!secret) {
      throw new BadRequestException('Deletion requests are not configured on this server.');
    }

    await firstValueFrom(
      this.httpService.post(
        `${this.identityBase()}/notifications/deletion-request`,
        {
          identityId,
          reason,
          message: message?.trim() || undefined,
          actorId: userId,
        },
        {
          headers: { 'x-internal-secret': secret },
          timeout: 15000,
        },
      ),
    );

    return {
      success: true,
      message:
        'Your deletion request has been submitted. You will receive a confirmation email shortly.',
    };
  }

  async getProfile(userId: string) {
    const user = await this.usersService.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found or inactive');
    }
    const applicantEmail = await this.getApplicantEmailForUser(user);
    return {
      id: user.id,
      email: user.email,
      roles: user.roles,
      cinNumber: (user as any).cinNumber ?? null,
      digitalIdentifier: (user as any).digitalIdentifier ?? null,
      hasOfficialPin: Boolean((user as any).pinHash),
      applicantEmail,
    };
  }

  async handleIdentityApproved(cinNumber: string): Promise<{ issuedPin: boolean }> {
    const cin = cinNumber.trim();
    const user = await this.usersService.findByCinNumber(cin);
    if (!user) {
      this.logger.warn(`Approval hook: no gateway user for CIN ${cin}`);
      return { issuedPin: false };
    }

    const digitalIdentifier = await this.ensureDigitalIdentifier(user);
    const applicantEmail = await this.getApplicantEmailForUser(user);
    let pin: string | undefined;
    let issuedPin = false;

    if (!(user as any).pinHash) {
      pin = await this.assignOfficialPin(user);
      issuedPin = true;
    }

    if (applicantEmail) {
      await this.sendOfficialCredentialsEmail({
        to: applicantEmail,
        cinNumber: cin,
        digitalIdentifier,
        pin,
        variant: 'approval',
      });
    }

    return { issuedPin };
  }

  async forgotOfficialPin(email: string): Promise<{ success: boolean; message: string }> {
    const normalized = email.trim().toLowerCase();
    const genericMessage =
      'If an approved account is linked to this email, you will receive your Digital Identifier and a new official PIN shortly.';

    try {
      const response = await firstValueFrom(
        this.httpService.get(`${this.identityBase()}/identities/approved-by-email`, {
          params: { email: normalized },
          timeout: 7000,
        }),
      );
      if (!response.data?.exists) {
        return { success: true, message: genericMessage };
      }

      const cinNumber = String(response.data.identity?.cinNumber ?? '').trim();
      const user = cinNumber ? await this.usersService.findByCinNumber(cinNumber) : null;
      if (!user) {
        return { success: true, message: genericMessage };
      }

      const digitalIdentifier = await this.ensureDigitalIdentifier(user);
      const pin = await this.assignOfficialPin(user);

      await this.sendOfficialCredentialsEmail({
        to: normalized,
        cinNumber,
        digitalIdentifier,
        pin,
        variant: 'pin_reset',
      });
    } catch (err) {
      this.logger.error(`Forgot PIN flow failed: ${(err as Error).message}`);
    }

    return { success: true, message: genericMessage };
  }

  async requestPinChangeOtp(userId: string): Promise<{ success: boolean; message: string; expiresIn?: number }> {
    const user = await this.usersService.findById(userId);
    if (!user || !(user as any).pinHash) {
      throw new BadRequestException('Official PIN is not set for this account.');
    }
    const applicantEmail = await this.getApplicantEmailForUser(user);
    if (!applicantEmail) {
      throw new BadRequestException('No applicant email found for this account.');
    }
    return this.otpService.sendEmailOtp(applicantEmail, 'pin_change');
  }

  async changeOfficialPin(userId: string, code: string, newPin: string): Promise<{ success: boolean; message: string }> {
    const user = await this.usersService.findById(userId);
    if (!user || !(user as any).pinHash) {
      throw new BadRequestException('Official PIN is not set for this account.');
    }
    const applicantEmail = await this.getApplicantEmailForUser(user);
    if (!applicantEmail) {
      throw new BadRequestException('No applicant email found for this account.');
    }

    const verified = await this.otpService.verifyEmailOtp(applicantEmail, code, 'pin_change');
    if (!verified.success) {
      throw new UnauthorizedException(verified.message);
    }

    (user as any).pinHash = await this.hashPin(newPin.trim());
    (user as any).officialPinLastIssued = newPin.trim();
    await user.save();

    return { success: true, message: 'Your official PIN has been updated.' };
  }

  private async generateUniqueDigitalIdentifier(): Promise<string> {
    // 10-digit numeric string
    for (let i = 0; i < 20; i++) {
      const candidate = Math.floor(1_000_000_000 + Math.random() * 9_000_000_000).toString();
      const existing = await this.usersService.findByDigitalIdentifier(candidate);
      if (!existing) return candidate;
    }
    // fallback: timestamp-based
    return (Date.now() % 10_000_000_000).toString().padStart(10, '0');
  }

  async followUpRegister(cinNumber: string, phone: string): Promise<TokenResponseDto & { digitalIdentifier: string }> {
    const cin = cinNumber.trim();
    const ph = phone.trim();
    const existing = await this.usersService.findByCinNumber(cin);
    if (existing) {
      // If user exists, ensure it has a digitalIdentifier
      const digitalIdentifier = existing.digitalIdentifier ?? (await this.generateUniqueDigitalIdentifier());
      if (!existing.digitalIdentifier) {
        (existing as any).digitalIdentifier = digitalIdentifier;
        await existing.save();
      }
      const tokens = await this.generateTokens(existing.id, existing.email, existing.roles);
      return { ...tokens, digitalIdentifier };
    }

    const digitalIdentifier = await this.generateUniqueDigitalIdentifier();
    // Create a placeholder email to satisfy existing schema; not used for login
    const email = `${cin}@mobileid.local`;
    const passwordHash = await bcrypt.hash(
      Math.random().toString(36).slice(2) + Date.now().toString(),
      this.configService.get<number>('BCRYPT_ROUNDS', 10),
    );
    const user = await this.usersService.createMobileUser({ cinNumber: cin, phone: ph, email, passwordHash });
    (user as any).digitalIdentifier = digitalIdentifier;
    await user.save();
    const tokens = await this.generateTokens(user.id, user.email, user.roles);
    return { ...tokens, digitalIdentifier };
  }

  async followUpLogin(cinNumber: string, phone: string, code: string): Promise<TokenResponseDto> {
    const cin = cinNumber.trim();
    const ph = phone.trim();
    const otp = await this.otpService.verifyOtp(ph, code);
    if (!otp.success) {
      throw new UnauthorizedException(otp.message);
    }
    const user = await this.usersService.findByCinNumber(cin);
    if (!user) {
      throw new UnauthorizedException('No request account found for this CIN. Start verification first.');
    }
    if (user.phone && user.phone !== ph) {
      throw new UnauthorizedException('Phone number does not match this CIN request.');
    }
    const tokens = await this.generateTokens(user.id, user.email, user.roles);
    return tokens;
  }

  async officialLogin(digitalIdentifier: string, pin: string): Promise<TokenResponseDto> {
    const di = digitalIdentifier.trim();
    const user = await this.usersService.findByDigitalIdentifier(di);
    if (!user || !(user as any).pinHash) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const ok = await bcrypt.compare(pin, (user as any).pinHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');
    return this.generateTokens(user.id, user.email, user.roles);
  }

  async issueOfficialPin(userId: string): Promise<{ digitalIdentifier: string; pin: string }> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    const digitalIdentifier = await this.ensureDigitalIdentifier(user);
    if ((user as any).pinHash) {
      throw new ConflictException('PIN already issued');
    }

    const pin = await this.assignOfficialPin(user);

    const cin = String((user as any).cinNumber ?? '').trim();
    const applicantEmail = await this.getApplicantEmailForUser(user);
    if (applicantEmail && cin) {
      await this.sendOfficialCredentialsEmail({
        to: applicantEmail,
        cinNumber: cin,
        digitalIdentifier,
        pin,
        variant: 'approval',
      });
    }

    return { digitalIdentifier, pin };
  }

  /**
   * Verify Google ID token and extract email
   */
  private async verifyGoogleToken(token: string): Promise<{ email: string; email_verified: boolean }> {
    if (!this.googleClient) {
      throw new BadRequestException('Google authentication is not configured');
    }

    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken: token,
        audience: this.configService.get<string>('GOOGLE_CLIENT_ID'),
      });

      const payload = ticket.getPayload();
      if (!payload || !payload.email) {
        throw new BadRequestException('Invalid Google token: email not found');
      }

      return {
        email: payload.email.toLowerCase(),
        email_verified: payload.email_verified === true,
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException('Invalid or expired Google token');
    }
  }

  async register(registerDto: RegisterDto): Promise<TokenResponseDto> {
    const email = registerDto.email.toLowerCase().trim();

    // Password policy is enforced via DTO validators (MinLength, Matches)
    // Additional server-side validation is redundant but kept for clarity

    // If Google token is provided, verify it
    if (registerDto.googleToken) {
      const googleData = await this.verifyGoogleToken(registerDto.googleToken);
      
      // Verify email is verified by Google
      if (!googleData.email_verified) {
        throw new BadRequestException('Google email is not verified. Please verify your email with Google first.');
      }

      // Ensure the email from token matches the provided email
      if (googleData.email !== email) {
        throw new BadRequestException('Email mismatch: Google account email does not match provided email');
      }
    }

    // IDENTITY-FIRST REGISTRATION (relaxed):
    // For your requested flow, account creation is allowed even when the
    // identity decision is still PENDING. We keep this call as a soft check
    // and log only; we no longer block registration if there is no approved
    // identity yet.
    const identityServiceUrl = this.configService.get<string>('IDENTITY_SERVICE_URL', 'http://localhost:3001');
    try {
      const response = await firstValueFrom(
        this.httpService.get(`${identityServiceUrl}/identities/by-email`, {
          params: { email, status: 'AUTO_APPROVED' },
        }),
      );

      if (!response.data?.exists) {
        const reviewResponse: any = await firstValueFrom(
          this.httpService.get(`${identityServiceUrl}/identities/by-email`, {
            params: { email, status: 'APPROVED_AFTER_REVIEW' },
          }),
        );

        if (!reviewResponse.data?.exists) {
          console.warn(
            'Registration without approved identity: no AUTO_APPROVED / APPROVED_AFTER_REVIEW record for email',
          );
        }
      }
    } catch (error) {
      console.warn('Could not verify identity approval. Registration still allowed.', error);
    }

    // Check if email already exists
    const existing = await this.usersService.findByEmail(email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(
      registerDto.password,
      this.configService.get<number>('BCRYPT_ROUNDS', 10),
    );

    // Create user with default USER role
    const user = await this.usersService.create(email, passwordHash);

    const tokens = await this.generateTokens(user.id, user.email, user.roles);
    return tokens;
  }

  async login(loginDto: LoginDto): Promise<TokenResponseDto> {
    const email = loginDto.email?.toLowerCase().trim() ?? '';
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('User is inactive');
    }

    // Safety: avoid bcrypt throwing if legacy user records are missing a hash
    if (!loginDto.password || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isValid = await bcrypt.compare(loginDto.password, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = await this.generateTokens(user.id, user.email, user.roles);
    return tokens;
  }

  async refreshToken(refreshToken: string): Promise<TokenResponseDto> {
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        email: string;
        roles?: UserRole[];
      }>(refreshToken, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });

      const user = await this.usersService.findById(payload.sub);
      if (!user || !user.isActive) {
        throw new UnauthorizedException('User not found or inactive');
      }

      const tokens = await this.generateTokens(user.id, user.email, user.roles);
      return tokens;
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      return null;
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return null;
    }

    // Strip sensitive fields
    const { passwordHash, ...safe } = user.toObject<User>();
    return safe;
  }

  private async generateTokens(userId: string, email: string, roles: UserRole[]) {
    const payload = { sub: userId, email, roles };
    
    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.getOrThrow<string>('JWT_SECRET'),
      // jsonwebtoken accepts string like "15m" but types are strict
      expiresIn: this.configService.get<string>('JWT_EXPIRATION', '12h') as any,
    });

    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      // jsonwebtoken accepts string like "7d" but types are strict
      expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRATION', '30d') as any,
    });

    return { accessToken, refreshToken };
  }
}
