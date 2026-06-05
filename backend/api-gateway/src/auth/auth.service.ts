import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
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
import { User, UserRole } from '../users/schemas/user.schema';

@Injectable()
export class AuthService {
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
    const digitalIdentifier = (user as any).digitalIdentifier as string | undefined;
    if (!digitalIdentifier) {
      throw new BadRequestException('Digital identifier not assigned yet');
    }
    if ((user as any).pinHash) {
      throw new ConflictException('PIN already issued');
    }

    const pin = Math.floor(100000 + Math.random() * 900000).toString(); // 6 digits
    const pinHash = await bcrypt.hash(
      pin,
      Number(this.configService.get('BCRYPT_ROUNDS', 10)),
    );
    (user as any).pinHash = pinHash;
    await user.save();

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
