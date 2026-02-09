import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Identity, IdentityDocument, IdentityStatus } from './schemas/identity.schema';
import { CreateIdentityDto } from './dto/create-identity.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { AuditLogService } from '../audit/audit-log.service';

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
