import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Req,
  BadRequestException,
} from '@nestjs/common';
import { Request } from 'express';
import { IdentitiesService } from './identities.service';
import { CreateIdentityDto } from './dto/create-identity.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { UpdateProgressDto } from './dto/update-progress.dto';
import { UpdateOcrDto } from './dto/update-ocr.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { Public } from '../common/decorators/public.decorator';

@Controller('identities')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IdentitiesController {
  constructor(private readonly identitiesService: IdentitiesService) {}

  @Post()
  @Public()
  @HttpCode(HttpStatus.CREATED)
  // Allow anonymous users to start identity verification (identity-driven signup)
  async create(@Body() createIdentityDto: CreateIdentityDto, @Req() req: Request) {
    const actorId = (req as any).user?.sub ?? 'anonymous';
    return this.identitiesService.create(createIdentityDto, actorId);
  }

  @Get('by-email')
  @Public()
  async findByEmail(@Query('email') email: string, @Query('status') status?: string) {
    if (!email) {
      throw new BadRequestException('Email is required');
    }
    // For registration check: look for AUTO_APPROVED or APPROVED_AFTER_REVIEW
    const targetStatus = (status as any) || 'AUTO_APPROVED';
    const identity = await this.identitiesService.findByEmailAndStatus(email, targetStatus);
    return identity ? { exists: true, identity } : { exists: false };
  }

  @Get('by-cin/:cinNumber')
  @Public()
  async findByCin(@Param('cinNumber') cinNumber: string) {
    if (!cinNumber) {
      throw new BadRequestException('CIN number is required');
    }
    const identity = await this.identitiesService.findByCinNumber(cinNumber);
    return identity ? { exists: true, identity: { id: identity._id.toString(), ...identity.toObject() } } : { exists: false };
  }

  @Get(':id')
  // Allow all authenticated users to view identities (users can view their own, admins/operators/auditors can view any)
  async findOne(@Param('id') id: string) {
    return this.identitiesService.findOne(id);
  }

  @Patch(':id/status')
  @HttpCode(HttpStatus.OK)
  @Roles('admin', 'operator')
  async updateStatus(
    @Param('id') id: string,
    @Body() updateStatusDto: UpdateStatusDto,
    @Req() req: Request,
  ) {
    const actorId = (req as any).user?.sub ?? 'system';
    return this.identitiesService.updateStatus(id, updateStatusDto, actorId);
  }

  @Patch(':id/progress')
  @Public()
  @HttpCode(HttpStatus.OK)
  async updateProgress(@Param('id') id: string, @Body() body: UpdateProgressDto) {
    return this.identitiesService.updateLastStep(id, body.lastStep);
  }

  @Patch(':id/ocr')
  @Public()
  @HttpCode(HttpStatus.OK)
  async updateOcr(@Param('id') id: string, @Body() body: UpdateOcrDto) {
    return this.identitiesService.updateOcrData(id, { firstName: body.firstName, lastName: body.lastName });
  }

  @Delete(':id')
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param('id') id: string) {
    await this.identitiesService.deleteById(id);
  }
}
