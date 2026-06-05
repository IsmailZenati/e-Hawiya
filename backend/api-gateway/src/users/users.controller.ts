import {
  Controller,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { UserRole } from './schemas/user.schema';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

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
    return this.usersService.updateRoles(id, roles);
  }

  @Patch(':id/status')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN)
  async updateStatus(
    @Param('id') id: string,
    @Body('isActive') isActive: boolean,
  ) {
    return this.usersService.updateStatus(id, isActive);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.ADMIN)
  async deleteUser(@Param('id') id: string) {
    const res = await this.usersService.deleteUserAndRelatedIdentity(id);
    if (!res.userDeleted) {
      throw new NotFoundException('User not found');
    }
  }
}
