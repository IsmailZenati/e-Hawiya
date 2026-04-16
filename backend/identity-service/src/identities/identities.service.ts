import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Identity, IdentityDocument, IdentityStatus } from './schemas/identity.schema';
import { CreateIdentityDto } from './dto/create-identity.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { AuditLogService } from '../audit/audit-log.service';
import { UpdateEvaluationDto } from './dto/update-evaluation.dto';
import axios from 'axios';
import * as FormData from 'form-data';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class IdentitiesService {
  constructor(
    @InjectModel(Identity.name) private identityModel: Model<IdentityDocument>,
    private auditLogService: AuditLogService,
  ) {}

  async create(createIdentityDto: CreateIdentityDto, actorId?: string): Promise<IdentityDocument> {
    // TODO: Validate CIN number uniqueness
    // TODO: Validate date of birth (age requirements, format)
    // TODO: Apply initial status rules (AUTO_APPROVED, AUTO_REJECTED, or PENDING)
    
    const identity = new this.identityModel({
      ...createIdentityDto,
      dob: new Date(createIdentityDto.dob),
      status: IdentityStatus.PENDING, // Default, will be determined by business rules
      statusHistory: [
        {
          status: IdentityStatus.PENDING,
          actorId: actorId || 'system',
          timestamp: new Date(),
        },
      ],
    });

    const savedIdentity = await identity.save();

    // TODO: Log creation audit entry
    await this.auditLogService.log({
      action: 'IDENTITY_CREATED',
      actorId: actorId || null,
      path: '/identities',
      details: { identityId: savedIdentity._id.toString() },
    });

    return savedIdentity;
  }

  async findOne(id: string): Promise<IdentityDocument> {
    // TODO: Add authorization checks
    const identity = await this.identityModel.findById(id).exec();
    
    if (!identity) {
      throw new NotFoundException(`Identity with ID ${id} not found`);
    }

    return identity;
  }

  async findByEmailAndStatus(
    email: string,
    status: IdentityStatus,
  ): Promise<IdentityDocument | null> {
    return this.identityModel.findOne({ email: email.toLowerCase(), status }).exec();
  }

  async findByCinNumber(cinNumber: string): Promise<IdentityDocument | null> {
    return this.identityModel.findOne({ cinNumber }).exec();
  }

  async findMany(filters?: {
    status?: IdentityStatus;
    email?: string;
    cinNumber?: string;
    limit?: number;
    skip?: number;
  }): Promise<IdentityDocument[]> {
    const q: Record<string, unknown> = {};
    if (filters?.status) q.status = filters.status;
    if (filters?.email) q.email = String(filters.email).toLowerCase();
    if (filters?.cinNumber) q.cinNumber = String(filters.cinNumber);
    const limit = Math.min(200, Math.max(1, Number(filters?.limit ?? 50)));
    const skip = Math.max(0, Number(filters?.skip ?? 0));
    return this.identityModel.find(q).sort({ updatedAt: -1 }).skip(skip).limit(limit).exec();
  }

  async linkToUser(identityId: string, userId: string): Promise<IdentityDocument> {
    const identity = await this.identityModel.findById(identityId).exec();
    if (!identity) {
      throw new NotFoundException(`Identity with ID ${identityId} not found`);
    }
    identity.userId = userId;
    return identity.save();
  }

  async updateStatus(
    id: string,
    updateStatusDto: UpdateStatusDto,
    actorId?: string,
  ): Promise<IdentityDocument> {
    // TODO: Validate status transition rules
    // TODO: Check if actor has permission to change status
    // TODO: Validate business rules based on rulesVersion

    const identity = await this.identityModel.findById(id).exec();
    
    if (!identity) {
      throw new NotFoundException(`Identity with ID ${id} not found`);
    }

    // Append new status entry to history
    const statusEntry = {
      status: updateStatusDto.status,
      actorId: actorId || 'system',
      reason: updateStatusDto.reason,
      timestamp: new Date(),
      rulesVersion: updateStatusDto.rulesVersion,
    };

    identity.statusHistory.push(statusEntry);
    identity.status = updateStatusDto.status;

    const updatedIdentity = await identity.save();

    // Log status change audit entry
    await this.auditLogService.log({
      action: 'IDENTITY_STATUS_CHANGED',
      actorId: actorId || null,
      path: `/identities/${id}/status`,
      details: {
        identityId: id,
        oldStatus: identity.statusHistory[identity.statusHistory.length - 2]?.status,
        newStatus: updateStatusDto.status,
        reason: updateStatusDto.reason,
        rulesVersion: updateStatusDto.rulesVersion,
      },
    });

    return updatedIdentity;
  }

  async updateLastStep(id: string, lastStep: number): Promise<IdentityDocument> {
    const identity = await this.identityModel.findById(id).exec();
    if (!identity) {
      throw new NotFoundException(`Identity with ID ${id} not found`);
    }
    identity.lastStep = Math.min(6, Math.max(0, lastStep));
    return identity.save();
  }

  async updateOcrData(id: string, data: { firstName?: string; lastName?: string }): Promise<IdentityDocument> {
    const identity = await this.identityModel.findById(id).exec();
    if (!identity) {
      throw new NotFoundException(`Identity with ID ${id} not found`);
    }
    if (data.firstName !== undefined) identity.firstName = data.firstName;
    if (data.lastName !== undefined) identity.lastName = data.lastName;
    return identity.save();
  }

  async updateArtifactPath(
    id: string,
    type: 'cinFront' | 'cinBack' | 'selfie' | 'livenessVideo',
    filePath: string,
    actorId?: string,
  ): Promise<IdentityDocument> {
    const identity = await this.identityModel.findById(id).exec();
    if (!identity) throw new NotFoundException(`Identity with ID ${id} not found`);

    if (type === 'cinFront') identity.cinFrontPath = filePath;
    if (type === 'cinBack') identity.cinBackPath = filePath;
    if (type === 'selfie') identity.selfiePath = filePath;
    if (type === 'livenessVideo') identity.livenessVideoPath = filePath;

    const updated = await identity.save();
    await this.auditLogService.log({
      action: 'IDENTITY_ARTIFACT_UPLOADED',
      actorId: actorId || null,
      path: `/identities/${id}/artifacts/${type}`,
      details: { identityId: id, type, filePath },
    });
    return updated;
  }

  async updateEvaluation(id: string, dto: UpdateEvaluationDto, actorId?: string): Promise<IdentityDocument> {
    const identity = await this.identityModel.findById(id).exec();
    if (!identity) throw new NotFoundException(`Identity with ID ${id} not found`);

    if (dto.ocrScore !== undefined) identity.ocrScore = dto.ocrScore;
    if (dto.faceScore !== undefined) identity.faceScore = dto.faceScore;
    if (dto.livenessScore !== undefined) identity.livenessScore = dto.livenessScore;
    if (dto.decision !== undefined) identity.decision = dto.decision;
    if (dto.verificationFlags !== undefined) identity.verificationFlags = dto.verificationFlags;

    const updated = await identity.save();
    await this.auditLogService.log({
      action: 'IDENTITY_EVALUATION_UPDATED',
      actorId: actorId || null,
      path: `/identities/${id}/evaluation`,
      details: {
        identityId: id,
        ocrScore: dto.ocrScore,
        faceScore: dto.faceScore,
        livenessScore: dto.livenessScore,
        decision: dto.decision,
      },
    });
    return updated;
  }

  async runFaceMatchFromArtifacts(
    id: string,
    actorId?: string,
  ): Promise<
    | { ok: true; matchPercent: number; passed: boolean; message: string }
    | { ok: false; recapture: 'cin-front' | 'selfie'; message: string }
  > {
    const identity = await this.identityModel.findById(id).exec();
    if (!identity) throw new NotFoundException(`Identity with ID ${id} not found`);

    const faceBaseUrl = (process.env.FACE_SERVICE_URL || 'http://localhost:8004').replace(/\/$/, '');
    const embedUrl = `${faceBaseUrl}/face/embed`;
    const compareUrl = `${faceBaseUrl}/face/compare`;

    const cinRel = identity.cinFrontPath;
    const selfieRel = identity.selfiePath;
    if (!cinRel) {
      return { ok: false, recapture: 'cin-front', message: 'Missing CIN front image' };
    }
    if (!selfieRel) {
      return { ok: false, recapture: 'selfie', message: 'Missing selfie image' };
    }

    const cinAbs = path.resolve(process.cwd(), cinRel);
    const selfieAbs = path.resolve(process.cwd(), selfieRel);
    if (!fs.existsSync(cinAbs)) {
      return { ok: false, recapture: 'cin-front', message: 'CIN front file is missing on server' };
    }
    if (!fs.existsSync(selfieAbs)) {
      return { ok: false, recapture: 'selfie', message: 'Selfie file is missing on server' };
    }

    const postEmbed = async (buf: Buffer, filename: string) => {
      const form = new FormData();
      form.append('file', buf, { filename });
      const res = await axios.post(embedUrl, form, {
        headers: form.getHeaders(),
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
        timeout: 20000,
      });
      return res.data as { embedding: number[]; face_detected: boolean; embedding_dim: number; model: string; version: string };
    };

    const cinBuf = fs.readFileSync(cinAbs);
    const selfieBuf = fs.readFileSync(selfieAbs);

    const docEmbed = await postEmbed(cinBuf, path.basename(cinAbs));
    if (!docEmbed.face_detected || !Array.isArray(docEmbed.embedding) || docEmbed.embedding.length === 0) {
      await this.auditLogService.log({
        action: 'FACE_MATCH_RUN',
        actorId: actorId || null,
        path: `/identities/${id}/face-match`,
        details: { identityId: id, ok: false, recapture: 'cin-front', reason: 'NO_FACE_IN_CIN' },
      });
      return { ok: false, recapture: 'cin-front', message: 'No face detected on CIN front' };
    }

    const selfieEmbed = await postEmbed(selfieBuf, path.basename(selfieAbs));
    if (!selfieEmbed.face_detected || !Array.isArray(selfieEmbed.embedding) || selfieEmbed.embedding.length === 0) {
      await this.auditLogService.log({
        action: 'FACE_MATCH_RUN',
        actorId: actorId || null,
        path: `/identities/${id}/face-match`,
        details: { identityId: id, ok: false, recapture: 'selfie', reason: 'NO_FACE_IN_SELFIE' },
      });
      return { ok: false, recapture: 'selfie', message: 'No face detected in selfie' };
    }

    const cmpRes = await axios.post(
      compareUrl,
      { embeddingA: docEmbed.embedding, embeddingB: selfieEmbed.embedding },
      { timeout: 20000 },
    );
    const cmp = cmpRes.data as { score: number; match: boolean; threshold: number };
    const score = typeof cmp.score === 'number' ? cmp.score : 0;
    const matchPercent = Math.round(Math.max(0, Math.min(1, score)) * 100);
    const passed = Boolean(cmp.match);

    identity.faceScore = score;
    identity.verificationFlags = {
      ...(identity.verificationFlags ?? {}),
      faceMatch: {
        score,
        matchPercent,
        match: passed,
        threshold: cmp.threshold,
        at: new Date().toISOString(),
      },
    };
    await identity.save();

    await this.auditLogService.log({
      action: 'FACE_MATCH_RUN',
      actorId: actorId || null,
      path: `/identities/${id}/face-match`,
      details: {
        identityId: id,
        ok: true,
        score,
        matchPercent,
        match: passed,
        threshold: cmp.threshold,
      },
    });

    return {
      ok: true,
      matchPercent,
      passed,
      message: passed ? 'Face match successful' : 'Face match failed',
    };
  }

  async deleteById(id: string): Promise<void> {
    const result = await this.identityModel.findByIdAndDelete(id).exec();
    if (!result) {
      throw new NotFoundException(`Identity with ID ${id} not found`);
    }
    await this.auditLogService.log({
      action: 'IDENTITY_DELETED',
      actorId: null,
      path: `/identities/${id}`,
      details: { identityId: id },
    });
  }
}
