import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AuditLog, AuditLogDocument } from './schemas/audit-log.schema';

export interface AuditLogEntry {
  action: string;
  actorId: string | null;
  path: string;
  details: Record<string, any>;
}

@Injectable()
export class AuditLogService {
  constructor(
    @InjectModel(AuditLog.name) private auditLogModel: Model<AuditLogDocument>,
  ) {}

  async log(entry: AuditLogEntry): Promise<AuditLogDocument> {
    const auditLog = new this.auditLogModel({
      ...entry,
      timestamp: new Date(),
    });

    return auditLog.save();
  }

  async findAll(filters?: {
    actorId?: string;
    action?: string;
    identityId?: string;
    startDate?: Date;
    endDate?: Date;
  }): Promise<AuditLogDocument[]> {
    const query = this.auditLogModel.find();

    if (filters?.actorId) {
      query.where('actorId').equals(filters.actorId);
    }

    if (filters?.action === 'HTTP_ACCESS') {
      query.where('action').exists(false);
      query.where('method').exists(true);
    } else if (filters?.action) {
      query.where('action').equals(filters.action);
    }

    if (filters?.identityId) {
      query.where('details.identityId').equals(filters.identityId);
    }

    if (filters?.startDate || filters?.endDate) {
      const timestampQuery: any = {};
      if (filters.startDate) {
        timestampQuery.$gte = filters.startDate;
      }
      if (filters.endDate) {
        timestampQuery.$lte = filters.endDate;
      }
      query.where('timestamp', timestampQuery);
    }

    return query.sort({ timestamp: -1 }).exec();
  }
}
