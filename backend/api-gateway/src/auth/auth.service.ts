import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { TokenResponseDto } from './dto/token-response.dto';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async register(registerDto: RegisterDto): Promise<TokenResponseDto> {
    // TODO: Check if user already exists
    // TODO: Hash password using bcrypt
    // TODO: Create user with default role 'user'
    // TODO: Generate access token and refresh token
    // TODO: Return tokens
    throw new Error('Not implemented');
  }

  async login(loginDto: LoginDto): Promise<TokenResponseDto> {
    // TODO: Find user by email
    // TODO: Verify password using bcrypt.compare
    // TODO: If invalid, throw UnauthorizedException
    // TODO: Generate access token and refresh token
    // TODO: Return tokens
    throw new Error('Not implemented');
  }

  async refreshToken(refreshToken: string): Promise<TokenResponseDto> {
    // TODO: Verify refresh token
    // TODO: Extract user ID from token
    // TODO: Find user by ID
    // TODO: Generate new access token and refresh token (rotation)
    // TODO: Return new tokens
    throw new Error('Not implemented');
  }

  async validateUser(email: string, password: string): Promise<any> {
    // TODO: Find user by email
    // TODO: Compare password hash
    // TODO: Return user object without password if valid, null otherwise
    throw new Error('Not implemented');
  }

  private async generateTokens(userId: string, email: string) {
    const payload = { sub: userId, email };
    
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
