import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { IdentitiesService } from './identities.service';
import { CreateIdentityDto } from './dto/create-identity.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';

@Controller('identities')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IdentitiesController {
  constructor(private readonly identitiesService: IdentitiesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles('admin', 'operator')
  async create(@Body() createIdentityDto: CreateIdentityDto, @Req() req: Request) {
    const actorId = (req as any).user?.sub ?? 'system';
    return this.identitiesService.create(createIdentityDto, actorId);
  }

  @Get(':id')
  @Roles('admin', 'operator', 'auditor')
  async findOne(@Param('id') id: string) {
    return this.identitiesService.findOne(id);
  }

  @Patch(':id/status')
  @HttpCode(HttpStatus.OK)
  @Roles('admin', 'operator')
  async updateStatus(
    @Param('id') id: string,
    @Body() updateStatusDto: UpdateStatusDto,
  ) {
    const req = (arguments[2] as Request) ?? ({} as Request);
    const actorId = (req as any).user?.sub ?? 'system';
    return this.identitiesService.updateStatus(id, updateStatusDto, actorId);
  }
}
