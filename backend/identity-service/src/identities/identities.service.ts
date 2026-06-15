import { Injectable, NotFoundException, Logger, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Identity, IdentityDocument, IdentityStatus } from './schemas/identity.schema';
import { CreateIdentityDto } from './dto/create-identity.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { AuditLogService } from '../audit/audit-log.service';
import { UpdateEvaluationDto } from './dto/update-evaluation.dto';
import { UpdateContactDto } from './dto/update-contact.dto';
import axios from 'axios';
import * as FormData from 'form-data';
import * as fs from 'fs';
import * as path from 'path';
import { MailService } from '../mail/mail.service';

@Injectable()
export class IdentitiesService {
  private readonly logger = new Logger(IdentitiesService.name);

  constructor(
    @InjectModel(Identity.name) private identityModel: Model<IdentityDocument>,
    private auditLogService: AuditLogService,
    private mailService: MailService,
  ) {}

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  async create(createIdentityDto: CreateIdentityDto, actorId?: string): Promise<IdentityDocument> {
    // TODO: Validate CIN number uniqueness
    // TODO: Validate date of birth (age requirements, format)
    // TODO: Apply initial status rules (AUTO_APPROVED, AUTO_REJECTED, or PENDING)
    
    const identity = new this.identityModel({
      ...createIdentityDto,
      email: this.normalizeEmail(createIdentityDto.email),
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

    try {
      const savedIdentity = await identity.save();

      await this.auditLogService.log({
        action: 'IDENTITY_CREATED',
        actorId: actorId || null,
        path: '/identities',
        details: { identityId: savedIdentity._id.toString() },
      });

      void this.mailService.sendApplicationPendingEmail({
        to: savedIdentity.email,
        cinNumber: savedIdentity.cinNumber,
        variant: 'new',
      });

      return savedIdentity;
    } catch (e: any) {
      // Duplicate cinNumber (race, double submit, or DB row still present): return existing row
      const dupCin =
        e?.code === 11000 && (e?.keyPattern?.cinNumber != null || e?.keyValue?.cinNumber != null);
      if (dupCin) {
        const existing = await this.identityModel.findOne({ cinNumber: createIdentityDto.cinNumber }).exec();
        if (existing) {
          return this.mergeContactOnExisting(existing, {
            email: createIdentityDto.email,
            phone: createIdentityDto.phone,
          });
        }
      }
      throw e;
    }
  }

  async findOne(id: string): Promise<IdentityDocument> {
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
    return this.identityModel.findOne({ email: this.normalizeEmail(email), status }).exec();
  }

  async findApprovedByEmail(email: string): Promise<IdentityDocument | null> {
    return this.identityModel
      .findOne({
        email: this.normalizeEmail(email),
        status: { $in: [IdentityStatus.AUTO_APPROVED, IdentityStatus.APPROVED_AFTER_REVIEW] },
      })
      .exec();
  }

  private async notifyGatewayIdentityApproved(cinNumber: string): Promise<void> {
    const gatewayUrl = (process.env.API_GATEWAY_URL || 'http://localhost:3000').replace(/\/$/, '');
    const secret = process.env.INTERNAL_API_SECRET?.trim();
    if (!secret) {
      this.logger.warn(
        'INTERNAL_API_SECRET not set — skipping official credentials issuance on approval',
      );
      return;
    }
    try {
      await axios.post(
        `${gatewayUrl}/auth/internal/identity-approved`,
        { cinNumber },
        {
          headers: { 'x-internal-secret': secret },
          timeout: 15000,
        },
      );
    } catch (err) {
      this.logger.error(
        `Failed to notify API gateway of approval for CIN ${cinNumber}: ${(err as Error).message}`,
      );
    }
  }

  private async mergeContactOnExisting(
    existing: IdentityDocument,
    contact: { email?: string; phone?: string },
  ): Promise<IdentityDocument> {
    let dirty = false;
    if (contact.email) {
      const normalized = this.normalizeEmail(contact.email);
      if (existing.email !== normalized) {
        existing.email = normalized;
        dirty = true;
      }
    }
    if (contact.phone?.trim() && existing.phone !== contact.phone.trim()) {
      existing.phone = contact.phone.trim();
      dirty = true;
    }
    if (dirty) {
      return existing.save();
    }
    return existing;
  }

  async updateContact(id: string, dto: UpdateContactDto): Promise<IdentityDocument> {
    const identity = await this.findOne(id);
    return this.mergeContactOnExisting(identity, {
      email: dto.email,
      phone: dto.phone,
    });
  }

  async findByCinNumber(cinNumber: string): Promise<IdentityDocument | null> {
    return this.identityModel.findOne({ cinNumber }).exec();
  }

  async findMany(filters?: {
    status?: IdentityStatus;
    email?: string;
    cinNumber?: string;
    deletionPending?: boolean;
    limit?: number;
    skip?: number;
  }): Promise<IdentityDocument[]> {
    const q: Record<string, unknown> = {};
    if (filters?.status) q.status = filters.status;
    if (filters?.deletionPending) {
      q['deletionRequest.status'] = 'PENDING';
    }
    if (filters?.email) {
      const email = String(filters.email).toLowerCase().trim();
      q.email = { $regex: email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    }
    if (filters?.cinNumber) q.cinNumber = String(filters.cinNumber);
    const limit = Math.min(200, Math.max(1, Number(filters?.limit ?? 50)));
    const skip = Math.max(0, Number(filters?.skip ?? 0));
    return this.identityModel.find(q).sort({ updatedAt: -1 }).skip(skip).limit(limit).exec();
  }

  async getDashboardKpis(days: number = 7): Promise<{
    generatedAt: string;
    windowDays: number;
    totals: { all: number; activeQueue: number };
    statusCounts: Record<string, number>;
    decisionCounts: Record<string, number>;
    riskSummary: { legit: number; suspicious: number; pending: number; rejected: number; needsReview: number };
    averages: { ocr: number | null; face: number | null; liveness: number | null };
    recent: { createdLastWindow: number; reviewedLastWindow: number };
  }> {
    const windowDays = Math.min(90, Math.max(1, Number(days || 7)));
    const now = new Date();
    const from = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);

    const [totalAll, rawStatus, rawDecision, avgRow, recentCreated, recentReviewed] = await Promise.all([
      this.identityModel.countDocuments({}).exec(),
      this.identityModel.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]).exec(),
      this.identityModel.aggregate([{ $group: { _id: '$decision', count: { $sum: 1 } } }]).exec(),
      this.identityModel
        .aggregate([
          {
            $group: {
              _id: null,
              ocr: {
                $avg: {
                  $cond: [{ $and: [{ $ne: ['$ocrScore', null] }, { $isNumber: '$ocrScore' }] }, '$ocrScore', null],
                },
              },
              face: {
                $avg: {
                  $cond: [{ $and: [{ $ne: ['$faceScore', null] }, { $isNumber: '$faceScore' }] }, '$faceScore', null],
                },
              },
              liveness: {
                $avg: {
                  $cond: [{ $and: [{ $ne: ['$livenessScore', null] }, { $isNumber: '$livenessScore' }] }, '$livenessScore', null],
                },
              },
            },
          },
        ])
        .exec(),
      this.identityModel.countDocuments({ createdAt: { $gte: from } }).exec(),
      this.identityModel
        .countDocuments({
          updatedAt: { $gte: from },
          status: { $in: [IdentityStatus.AUTO_APPROVED, IdentityStatus.APPROVED_AFTER_REVIEW, IdentityStatus.AUTO_REJECTED, IdentityStatus.REJECTED_AFTER_REVIEW] },
        })
        .exec(),
    ]);

    const statusCounts: Record<string, number> = {};
    for (const row of rawStatus as Array<{ _id: string; count: number }>) {
      if (row?._id) statusCounts[String(row._id)] = Number(row.count ?? 0);
    }

    const decisionCounts: Record<string, number> = {};
    for (const row of rawDecision as Array<{ _id: string; count: number }>) {
      if (row?._id) decisionCounts[String(row._id)] = Number(row.count ?? 0);
    }

    const legit = (statusCounts[IdentityStatus.AUTO_APPROVED] ?? 0) + (statusCounts[IdentityStatus.APPROVED_AFTER_REVIEW] ?? 0);
    const suspicious = statusCounts[IdentityStatus.MANUAL_REVIEW] ?? 0;
    const pending = statusCounts[IdentityStatus.PENDING] ?? 0;
    const rejected = (statusCounts[IdentityStatus.AUTO_REJECTED] ?? 0) + (statusCounts[IdentityStatus.REJECTED_AFTER_REVIEW] ?? 0);
    const needsReview = Math.max(0, totalAll - (legit + suspicious + pending + rejected));

    const firstAvg = (avgRow?.[0] as { ocr?: number; face?: number; liveness?: number } | undefined) ?? {};
    const norm = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Number(v.toFixed(4)) : null);

    return {
      generatedAt: now.toISOString(),
      windowDays,
      totals: {
        all: totalAll,
        activeQueue: pending + suspicious,
      },
      statusCounts,
      decisionCounts,
      riskSummary: { legit, suspicious, pending, rejected, needsReview },
      averages: {
        ocr: norm(firstAvg.ocr),
        face: norm(firstAvg.face),
        liveness: norm(firstAvg.liveness),
      },
      recent: {
        createdLastWindow: recentCreated,
        reviewedLastWindow: recentReviewed,
      },
    };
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

    const previousStatus = identity.status;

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
        oldStatus: previousStatus,
        newStatus: updateStatusDto.status,
        reason: updateStatusDto.reason,
        rulesVersion: updateStatusDto.rulesVersion,
      },
    });

    if (previousStatus !== updateStatusDto.status) {
      const terminalStatuses: IdentityStatus[] = [
        IdentityStatus.AUTO_APPROVED,
        IdentityStatus.AUTO_REJECTED,
        IdentityStatus.APPROVED_AFTER_REVIEW,
        IdentityStatus.REJECTED_AFTER_REVIEW,
      ];
      if (terminalStatuses.includes(updateStatusDto.status)) {
        void this.mailService.sendIdentityDecisionEmail({
          to: updatedIdentity.email,
          cinNumber: updatedIdentity.cinNumber,
          newStatus: updateStatusDto.status,
          previousStatus,
          reason: updateStatusDto.reason,
        });
        if (
          updateStatusDto.status === IdentityStatus.AUTO_APPROVED ||
          updateStatusDto.status === IdentityStatus.APPROVED_AFTER_REVIEW
        ) {
          await this.notifyGatewayIdentityApproved(updatedIdentity.cinNumber);
        }
      } else if (updateStatusDto.status === IdentityStatus.MANUAL_REVIEW) {
        void this.mailService.sendManualReviewEmail({
          to: updatedIdentity.email,
          cinNumber: updatedIdentity.cinNumber,
          previousStatus,
        });
      } else if (
        updateStatusDto.status === IdentityStatus.PENDING &&
        previousStatus !== IdentityStatus.PENDING
      ) {
        void this.mailService.sendApplicationPendingEmail({
          to: updatedIdentity.email,
          cinNumber: updatedIdentity.cinNumber,
          variant: 'updated',
        });
      }
    }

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
    type: 'cinFront' | 'cinBack' | 'passport' | 'selfie' | 'livenessVideo',
    filePath: string,
    actorId?: string,
  ): Promise<IdentityDocument> {
    const identity = await this.identityModel.findById(id).exec();
    if (!identity) throw new NotFoundException(`Identity with ID ${id} not found`);

    if (type === 'cinFront') identity.cinFrontPath = filePath;
    if (type === 'cinBack') identity.cinBackPath = filePath;
    if (type === 'passport') identity.passportPath = filePath;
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

  /** Map decision-engine output to identity workflow status (triggers applicant emails). */
  private statusFromEngineDecision(decision?: string): IdentityStatus | null {
    if (!decision) return null;
    switch (decision) {
      case 'AUTO_APPROVED':
        return IdentityStatus.AUTO_APPROVED;
      case 'AUTO_REJECTED':
        return IdentityStatus.AUTO_REJECTED;
      case 'MANUAL_REVIEW':
        return IdentityStatus.MANUAL_REVIEW;
      default:
        return null;
    }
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

    const nextStatus = this.statusFromEngineDecision(dto.decision);
    if (nextStatus && nextStatus !== updated.status) {
      const rulesVersion =
        typeof dto.verificationFlags?.rulesVersion === 'string'
          ? dto.verificationFlags.rulesVersion
          : undefined;
      return this.updateStatus(
        id,
        { status: nextStatus, rulesVersion },
        actorId,
      );
    }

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

    const docRel = identity.passportPath || identity.cinFrontPath;
    const selfieRel = identity.selfiePath;
    if (!docRel) {
      return { ok: false, recapture: 'cin-front', message: 'Missing document image (CIN front or passport)' };
    }
    if (!selfieRel) {
      return { ok: false, recapture: 'selfie', message: 'Missing selfie image' };
    }

    const cinAbs = path.resolve(process.cwd(), docRel);
    const selfieAbs = path.resolve(process.cwd(), selfieRel);
    if (!fs.existsSync(cinAbs)) {
      return { ok: false, recapture: 'cin-front', message: 'Document image file is missing on server' };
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
        details: { identityId: id, ok: false, recapture: 'cin-front', reason: 'NO_FACE_IN_DOCUMENT' },
      });
      return { ok: false, recapture: 'cin-front', message: 'No face detected on your ID document' };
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

  async requestDeletion(
    id: string,
    reason: string,
    message: string | undefined,
    actorId?: string,
  ): Promise<IdentityDocument> {
    const identity = await this.identityModel.findById(id).exec();
    if (!identity) {
      throw new NotFoundException(`Identity with ID ${id} not found`);
    }
    if (identity.deletionRequest?.status === 'PENDING') {
      throw new ConflictException('A deletion request is already pending for this account.');
    }

    identity.deletionRequest = {
      reason,
      message: message?.trim() || undefined,
      requestedAt: new Date(),
      status: 'PENDING',
    };
    const updated = await identity.save();

    await this.auditLogService.log({
      action: 'ACCOUNT_DELETION_REQUESTED',
      actorId: actorId || null,
      path: `/identities/${id}/deletion-request`,
      details: {
        identityId: id,
        cinNumber: identity.cinNumber,
        reason,
        hasMessage: Boolean(message?.trim()),
      },
    });

    void this.mailService.sendDeletionRequestEmail({
      to: updated.email,
      cinNumber: updated.cinNumber,
      reason,
      message,
    });

    return updated;
  }

  private gatewayBase(): string {
    return (process.env.API_GATEWAY_URL || 'http://localhost:3000').replace(/\/$/, '');
  }

  private internalSecret(): string | undefined {
    return process.env.INTERNAL_API_SECRET?.trim();
  }

  private async deleteGatewayMobileUser(cinNumber: string): Promise<void> {
    const secret = this.internalSecret();
    if (!secret) {
      this.logger.warn('INTERNAL_API_SECRET not set — gateway user not removed on deletion approval');
      return;
    }
    try {
      await axios.post(
        `${this.gatewayBase()}/users/internal/delete-mobile-by-cin`,
        { cinNumber },
        { headers: { 'x-internal-secret': secret }, timeout: 15000 },
      );
    } catch (err) {
      this.logger.error(
        `Failed to delete gateway user for CIN ${cinNumber}: ${(err as Error).message}`,
      );
    }
  }

  async approveDeletionRequest(id: string, actorId?: string): Promise<void> {
    const identity = await this.identityModel.findById(id).exec();
    if (!identity) {
      throw new NotFoundException(`Identity with ID ${id} not found`);
    }
    if (identity.deletionRequest?.status !== 'PENDING') {
      throw new ConflictException('No pending deletion request for this account.');
    }

    const email = identity.email;
    const cinNumber = identity.cinNumber;
    const reason = identity.deletionRequest.reason;

    await this.deleteGatewayMobileUser(cinNumber);
    await this.deleteById(id);

    void this.mailService.sendDeletionApprovedEmail({
      to: email,
      cinNumber,
      reason,
    });

    await this.auditLogService.log({
      action: 'ACCOUNT_DELETION_APPROVED',
      actorId: actorId || null,
      path: `/identities/${id}/deletion-request/approve`,
      details: { identityId: id, cinNumber, reason },
    });
  }

  async denyDeletionRequest(id: string, actorId?: string): Promise<IdentityDocument> {
    const identity = await this.identityModel.findById(id).exec();
    if (!identity) {
      throw new NotFoundException(`Identity with ID ${id} not found`);
    }
    if (identity.deletionRequest?.status !== 'PENDING') {
      throw new ConflictException('No pending deletion request for this account.');
    }

    identity.deletionRequest = {
      ...identity.deletionRequest,
      status: 'DENIED',
      processedAt: new Date(),
      processedBy: actorId || 'system',
    };
    const updated = await identity.save();

    void this.mailService.sendDeletionDeniedEmail({
      to: updated.email,
      cinNumber: updated.cinNumber,
    });

    await this.auditLogService.log({
      action: 'ACCOUNT_DELETION_DENIED',
      actorId: actorId || null,
      path: `/identities/${id}/deletion-request/deny`,
      details: { identityId: id, cinNumber: updated.cinNumber },
    });

    return updated;
  }
}
