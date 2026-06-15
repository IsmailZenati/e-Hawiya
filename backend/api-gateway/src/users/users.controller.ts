import {
  Controller,
  Get,
  Patch,
  Delete,
  Post,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  NotFoundException,
  ForbiddenException,
  UnauthorizedException,
  Headers,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { Public } from '../common/decorators/public.decorator';
import { UserRole } from './schemas/user.schema';
import { IsString, Matches } from 'class-validator';

class DeleteMobileByCinDto {
  @IsString()
  @Matches(/^\d{8}$/)
  cinNumber: string;
}

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly configService: ConfigService,
  ) {}

  private async assertAdminAccountMutable(
    userId: string,
    action: 'deactivated' | 'deleted' | 'demoted',
  ): Promise<void> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.roles?.includes(UserRole.ADMIN)) {
      throw new ForbiddenException(
        `Admin accounts cannot be ${action} from the app. Remove them directly in MongoDB if required.`,
      );
    }
  }

  @Get()
  @Roles(UserRole.ADMIN)
  async findAll() {
    // Return all users (without password hashes)
    const users = await this.usersService.findAll();
    return users.map((user) => ({
      id: user._id,
      email: user.email,
      roles: user.roles,
      isActive: user.isActive,
      createdAt: (user as any).createdAt,
      updatedAt: (user as any).updatedAt,
    }));
  }

  @Get('official/by-cin/:cinNumber')
  @Roles(UserRole.ADMIN)
  async officialCredentialsByCin(@Param('cinNumber') cinNumber: string) {
    const creds = await this.usersService.getOfficialCredentialsByCin(cinNumber);
    if (!creds) {
      throw new NotFoundException('No official account found for this CIN.');
    }
    return creds;
  }

  @Post('internal/delete-mobile-by-cin')
  @Public()
  @HttpCode(HttpStatus.OK)
  async deleteMobileByCin(
    @Body() dto: DeleteMobileByCinDto,
    @Headers('x-internal-secret') secret?: string,
  ) {
    const expected = this.configService.get<string>('INTERNAL_API_SECRET')?.trim();
    if (!expected || secret !== expected) {
      throw new UnauthorizedException('Invalid internal API secret');
    }
    const user = await this.usersService.findByCinNumber(dto.cinNumber.trim());
    if (!user) {
      return { deleted: false, message: 'No gateway user for this CIN.' };
    }
    await this.usersService.deleteById(String(user._id));
    return { deleted: true, message: 'Mobile user removed.' };
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  async findOne(@Param('id') id: string) {
    const user = await this.usersService.findById(id);
    if (!user) {
      return null;
    }
    return {
      id: user._id,
      email: user.email,
      roles: user.roles,
      isActive: user.isActive,
      createdAt: (user as any).createdAt,
      updatedAt: (user as any).updatedAt,
    };
  }

  @Patch(':id/roles')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN)
  async updateRoles(
    @Param('id') id: string,
    @Body('roles') roles: UserRole[],
  ) {
    const user = await this.usersService.findById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    const hadAdmin = user.roles?.includes(UserRole.ADMIN);
    const keepsAdmin = roles?.includes(UserRole.ADMIN);
    if (hadAdmin && !keepsAdmin) {
      throw new ForbiddenException(
        'Admin role cannot be removed from the app. Demote admins directly in MongoDB if required.',
      );
    }
    return this.usersService.updateRoles(id, roles);
  }

  @Patch(':id/status')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN)
  async updateStatus(
    @Param('id') id: string,
    @Body('isActive') isActive: boolean,
  ) {
    if (isActive === false) {
      await this.assertAdminAccountMutable(id, 'deactivated');
    }
    return this.usersService.updateStatus(id, isActive);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.ADMIN)
  async deleteUser(@Param('id') id: string) {
    await this.assertAdminAccountMutable(id, 'deleted');
    const res = await this.usersService.deleteUserAndRelatedIdentity(id);
    if (!res.userDeleted) {
      throw new NotFoundException('User not found');
    }
  }
}
