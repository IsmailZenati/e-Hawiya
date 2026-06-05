import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { OtpService } from '../otp/otp.service';
import * as bcrypt from 'bcrypt';
import { UnauthorizedException, ConflictException } from '@nestjs/common';
import { UserRole } from '../users/schemas/user.schema';
import { of } from 'rxjs';

jest.mock('bcrypt');

describe('AuthService', () => {
  let service: AuthService;
  let usersService: jest.Mocked<UsersService>;
  let jwtService: jest.Mocked<JwtService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: {
            findByEmail: jest.fn(),
            create: jest.fn(),
            findById: jest.fn(),
            findByCinNumber: jest.fn(),
            findByDigitalIdentifier: jest.fn(),
            createMobileUser: jest.fn(),
          },
        },
        {
          provide: JwtService,
          useValue: {
            signAsync: jest.fn(),
            verifyAsync: jest.fn(),
          },
        },
        {
          provide: HttpService,
          useValue: {
            get: jest.fn().mockReturnValue(of({ data: { exists: true } })),
            post: jest.fn().mockReturnValue(of({ data: {} })),
            delete: jest.fn().mockReturnValue(of({ data: {} })),
          },
        },
        {
          provide: OtpService,
          useValue: {
            verifyOtp: jest.fn().mockResolvedValue({ success: true, message: 'ok' }),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue('15m'),
            getOrThrow: jest.fn().mockReturnValue('secret'),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    usersService = module.get(UsersService) as jest.Mocked<UsersService>;
    jwtService = module.get(JwtService) as jest.Mocked<JwtService>;
  });

  it('registers new user and returns tokens', async () => {
    (usersService.findByEmail as jest.Mock).mockResolvedValue(null);
    (usersService.create as jest.Mock).mockResolvedValue({
      id: 'u1',
      email: 'test@example.com',
      roles: [UserRole.USER],
    });
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
    (jwtService.signAsync as jest.Mock).mockResolvedValueOnce('access').mockResolvedValueOnce('refresh');

    const res = await service.register({ email: 'test@example.com', password: 'password123' });
    expect(res).toEqual({ accessToken: 'access', refreshToken: 'refresh' });
  });

  it('throws on duplicate register', async () => {
    (usersService.findByEmail as jest.Mock).mockResolvedValue({ id: 'u1' } as any);
    await expect(
      service.register({ email: 'test@example.com', password: 'password123' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('logs in with valid credentials', async () => {
    (usersService.findByEmail as jest.Mock).mockResolvedValue({
      id: 'u1',
      email: 'test@example.com',
      passwordHash: 'hash',
      roles: [UserRole.OPERATOR],
      isActive: true,
    } as any);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    (jwtService.signAsync as jest.Mock).mockResolvedValueOnce('access').mockResolvedValueOnce('refresh');

    const res = await service.login({ email: 'test@example.com', password: 'password123' });
    expect(res.accessToken).toBe('access');
  });

  it('rejects invalid login', async () => {
    (usersService.findByEmail as jest.Mock).mockResolvedValue(null);
    await expect(
      service.login({ email: 'missing@example.com', password: 'password123' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

