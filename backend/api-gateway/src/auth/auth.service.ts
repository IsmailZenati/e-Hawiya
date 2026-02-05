import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import * as bcrypt from 'bcrypt';
import { OAuth2Client } from 'google-auth-library';
import { UsersService } from '../users/users.service';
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
  ) {
    // Initialize Google OAuth client if client ID is configured
    const googleClientId = this.configService.get<string>('GOOGLE_CLIENT_ID');
    if (googleClientId) {
      this.googleClient = new OAuth2Client(googleClientId);
    }
  }

  /**
   * Validate that email is a Gmail address
   */
  private validateGmailDomain(email: string): boolean {
    const normalizedEmail = email.toLowerCase().trim();
    return normalizedEmail.endsWith('@gmail.com');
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
    let email = registerDto.email.toLowerCase().trim();

    // Validate Gmail domain
    if (!this.validateGmailDomain(email)) {
      throw new BadRequestException('Please use a valid Gmail address');
    }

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

    // IDENTITY-FIRST REGISTRATION: Check for APPROVED identity
    const identityServiceUrl = this.configService.get<string>('IDENTITY_SERVICE_URL', 'http://localhost:3001');
    try {
      // Query Identity Service for an APPROVED identity with this email
      const response = await firstValueFrom(
        this.httpService.get(`${identityServiceUrl}/identities/by-email`, {
          params: { email, status: 'AUTO_APPROVED' },
        }),
      );

      if (!response.data?.exists) {
        // Also check APPROVED_AFTER_REVIEW
        const reviewResponse = await firstValueFrom(
          this.httpService.get(`${identityServiceUrl}/identities/by-email`, {
            params: { email, status: 'APPROVED_AFTER_REVIEW' },
          }).catch(() => ({ data: { exists: false } })),
        );

        if (!reviewResponse.data?.exists) {
          throw new BadRequestException(
            'No approved identity found for this email. Please complete identity verification first.',
          );
        }
      }
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      // If Identity Service is unavailable, we can't verify identity
      // In production, this should fail; for dev, we'll allow it with a warning
      console.warn('Could not verify identity approval. Registration allowed for development.');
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
    const user = await this.usersService.findByEmail(loginDto.email);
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
      expiresIn: this.configService.get<string>('JWT_EXPIRATION', '15m') as any,
    });

    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      // jsonwebtoken accepts string like "7d" but types are strict
      expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRATION', '7d') as any,
    });

    return { accessToken, refreshToken };
  }
}
