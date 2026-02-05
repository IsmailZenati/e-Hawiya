import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type IdentityDocument = Identity & Document;

export enum IdentityStatus {
  PENDING = 'PENDING',
  AUTO_APPROVED = 'AUTO_APPROVED',
  AUTO_REJECTED = 'AUTO_REJECTED',
  MANUAL_REVIEW = 'MANUAL_REVIEW',
  APPROVED_AFTER_REVIEW = 'APPROVED_AFTER_REVIEW',
  REJECTED_AFTER_REVIEW = 'REJECTED_AFTER_REVIEW',
}

export interface StatusHistoryEntry {
  status: IdentityStatus;
  actorId: string;
  reason?: string;
  timestamp: Date;
  rulesVersion?: string;
}

@Schema({ timestamps: true })
export class Identity {
  @Prop({ required: true })
  firstName: string;

  @Prop({ required: true })
  lastName: string;

  @Prop({ required: true })
  dob: Date;

  @Prop({ required: true, unique: true })
  cinNumber: string;

  @Prop({ required: true, lowercase: true, index: true })
  email: string;

  @Prop({ required: true })
  phone: string;

  @Prop({ required: true })
  mobileOperator: string;

  @Prop({
    type: String,
    enum: IdentityStatus,
    default: IdentityStatus.PENDING,
  })
  status: IdentityStatus;

  @Prop({ type: String, index: true })
  userId?: string; // Linked user account ID (set after account creation)

  @Prop({
    type: [
      {
        status: { type: String, enum: Object.values(IdentityStatus) },
        actorId: String,
        reason: String,
        timestamp: Date,
        rulesVersion: String,
      },
    ],
    default: [],
  })
  statusHistory: StatusHistoryEntry[];
}

export const IdentitySchema = SchemaFactory.createForClass(Identity);
