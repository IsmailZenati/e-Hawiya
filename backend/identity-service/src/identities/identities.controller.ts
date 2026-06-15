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
  UploadedFile,
  UseInterceptors,
  Res,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { Request } from 'express';
import { IdentitiesService } from './identities.service';
import { CreateIdentityDto } from './dto/create-identity.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { UpdateProgressDto } from './dto/update-progress.dto';
import { UpdateOcrDto } from './dto/update-ocr.dto';
import { UpdateEvaluationDto } from './dto/update-evaluation.dto';
import { UpdateContactDto } from './dto/update-contact.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { Public } from '../common/decorators/public.decorator';
import { IdentityStatus } from './schemas/identity.schema';

@Controller('identities')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IdentitiesController {
  constructor(private readonly identitiesService: IdentitiesService) {}

  private ensureDir(dir: string) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }

  private saveUploadedFile(identityId: string, kind: string, file: Express.Multer.File) {
    const uploadsRoot = path.resolve(process.cwd(), 'uploads', 'identities', identityId);
    this.ensureDir(uploadsRoot);
    const safeName = `${kind}-${Date.now()}-${file.originalname}`.replace(/[^\w.\-]+/g, '_');
    const dest = path.join(uploadsRoot, safeName);
    fs.writeFileSync(dest, file.buffer);
    // store relative path so it works across machines
    return path.relative(process.cwd(), dest);
  }

  @Get()
  @Roles('admin', 'operator', 'auditor', 'logger')
  async findMany(
    @Query('status') status?: string,
    @Query('email') email?: string,
    @Query('cinNumber') cinNumber?: string,
    @Query('deletionPending') deletionPending?: string,
    @Query('limit') limit?: string,
    @Query('skip') skip?: string,
  ) {
    const parsedStatus = status ? (String(status) as IdentityStatus) : undefined;
    const pendingOnly =
      deletionPending === 'true' || deletionPending === '1' || deletionPending === 'yes';
    return this.identitiesService.findMany({
      status: parsedStatus,
      email,
      cinNumber,
      deletionPending: pendingOnly,
      limit: limit ? Number(limit) : undefined,
      skip: skip ? Number(skip) : undefined,
    });
  }

  @Get('kpis/summary')
  @Roles('admin', 'operator', 'auditor', 'logger')
  async getKpiSummary(@Query('days') days?: string) {
    return this.identitiesService.getDashboardKpis(days ? Number(days) : 7);
  }

  @Post()
  @Public()
  @HttpCode(HttpStatus.CREATED)
  // Allow anonymous users to start identity verification (identity-driven signup)
  async create(@Body() createIdentityDto: CreateIdentityDto, @Req() req: Request) {
    const actorId = (req as any).user?.sub ?? 'anonymous';
    return this.identitiesService.create(createIdentityDto, actorId);
  }

  @Get('approved-by-email')
  @Public()
  async findApprovedByEmail(@Query('email') email: string) {
    if (!email) {
      throw new BadRequestException('Email is required');
    }
    const identity = await this.identitiesService.findApprovedByEmail(email);
    return identity
      ? { exists: true, identity: { id: identity._id.toString(), cinNumber: identity.cinNumber, email: identity.email } }
      : { exists: false };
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

  @Patch(':id/evaluation')
  @HttpCode(HttpStatus.OK)
  @Roles('admin', 'operator', 'auditor', 'user')
  async updateEvaluation(@Param('id') id: string, @Body() body: UpdateEvaluationDto, @Req() req: Request) {
    const actorId = (req as any).user?.sub ?? 'system';
    return this.identitiesService.updateEvaluation(id, body, actorId);
  }

  @Post(':id/face-match')
  @HttpCode(HttpStatus.OK)
  @Roles('admin', 'operator', 'auditor', 'user')
  async faceMatch(@Param('id') id: string, @Req() req: Request) {
    const actorId = (req as any).user?.sub ?? 'system';
    return this.identitiesService.runFaceMatchFromArtifacts(id, actorId);
  }

  @Post(':id/artifacts/cin-front')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  async uploadCinFront(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) throw new BadRequestException('file is required');
    const actorId = (req as any).user?.sub ?? 'system';
    const rel = this.saveUploadedFile(id, 'cin-front', file);
    return this.identitiesService.updateArtifactPath(id, 'cinFront', rel, actorId);
  }

  @Post(':id/artifacts/cin-back')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  async uploadCinBack(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) throw new BadRequestException('file is required');
    const actorId = (req as any).user?.sub ?? 'system';
    const rel = this.saveUploadedFile(id, 'cin-back', file);
    return this.identitiesService.updateArtifactPath(id, 'cinBack', rel, actorId);
  }

  @Post(':id/artifacts/passport')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  async uploadPassport(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) throw new BadRequestException('file is required');
    const actorId = (req as any).user?.sub ?? 'system';
    const rel = this.saveUploadedFile(id, 'passport', file);
    return this.identitiesService.updateArtifactPath(id, 'passport', rel, actorId);
  }

  @Post(':id/artifacts/selfie')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  async uploadSelfie(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) throw new BadRequestException('file is required');
    const actorId = (req as any).user?.sub ?? 'system';
    const rel = this.saveUploadedFile(id, 'selfie', file);
    return this.identitiesService.updateArtifactPath(id, 'selfie', rel, actorId);
  }

  @Post(':id/artifacts/liveness-video')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  async uploadLivenessVideo(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) throw new BadRequestException('file is required');
    const actorId = (req as any).user?.sub ?? 'system';
    const rel = this.saveUploadedFile(id, 'liveness', file);
    return this.identitiesService.updateArtifactPath(id, 'livenessVideo', rel, actorId);
  }

  @Get(':id/artifacts/:kind')
  @Roles('admin', 'operator', 'auditor')
  async getArtifact(
    @Param('id') id: string,
    @Param('kind') kind: string,
    @Res() res: Response,
  ) {
    const identity = await this.identitiesService.findOne(id);
    const map: Record<string, string | undefined> = {
      'cin-front': (identity as any).cinFrontPath,
      'cin-back': (identity as any).cinBackPath,
      passport: (identity as any).passportPath,
      selfie: (identity as any).selfiePath,
      'liveness-video': (identity as any).livenessVideoPath,
    };
    const rel = map[kind];
    if (!rel) throw new BadRequestException('Artifact not found');
    const abs = path.resolve(process.cwd(), rel);
    if (!fs.existsSync(abs)) throw new BadRequestException('Artifact file missing');
    return res.sendFile(abs);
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

  @Patch(':id/contact')
  @Public()
  @HttpCode(HttpStatus.OK)
  async updateContact(@Param('id') id: string, @Body() body: UpdateContactDto) {
    return this.identitiesService.updateContact(id, body);
  }

  @Patch(':id/ocr')
  @Public()
  @HttpCode(HttpStatus.OK)
  async updateOcr(@Param('id') id: string, @Body() body: UpdateOcrDto) {
    return this.identitiesService.updateOcrData(id, { firstName: body.firstName, lastName: body.lastName });
  }

  @Post(':id/deletion-request/approve')
  @Roles('admin', 'operator')
  @HttpCode(HttpStatus.OK)
  async approveDeletion(@Param('id') id: string, @Req() req: Request) {
    const actorId = (req as any).user?.sub ?? 'system';
    await this.identitiesService.approveDeletionRequest(id, actorId);
    return { success: true, message: 'Account deletion approved and processed.' };
  }

  @Post(':id/deletion-request/deny')
  @Roles('admin', 'operator')
  @HttpCode(HttpStatus.OK)
  async denyDeletion(@Param('id') id: string, @Req() req: Request) {
    const actorId = (req as any).user?.sub ?? 'system';
    const updated = await this.identitiesService.denyDeletionRequest(id, actorId);
    return { success: true, message: 'Deletion request denied.', identity: updated };
  }

  @Delete(':id')
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param('id') id: string) {
    await this.identitiesService.deleteById(id);
  }
}
