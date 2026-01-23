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
} from '@nestjs/common';
import { IdentitiesService } from './identities.service';
import { CreateIdentityDto } from './dto/create-identity.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

@Controller('identities')
@UseGuards(JwtAuthGuard) // TODO: Add proper JWT guard implementation
export class IdentitiesController {
  constructor(private readonly identitiesService: IdentitiesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createIdentityDto: CreateIdentityDto) {
    // TODO: Extract actorId from JWT token
    const actorId = 'system'; // Placeholder
    return this.identitiesService.create(createIdentityDto, actorId);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.identitiesService.findOne(id);
  }

  @Patch(':id/status')
  @HttpCode(HttpStatus.OK)
  async updateStatus(
    @Param('id') id: string,
    @Body() updateStatusDto: UpdateStatusDto,
  ) {
    // TODO: Extract actorId from JWT token
    const actorId = 'system'; // Placeholder
    return this.identitiesService.updateStatus(id, updateStatusDto, actorId);
  }
}
