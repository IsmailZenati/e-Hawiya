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
  @Prop()
  firstName?: string;

  @Prop()
  lastName?: string;

  @Prop({ required: true })
  dob: Date;

  @Prop({ required: true, unique: true })
  cinNumber: string;

  @Prop({ required: true, lowercase: true, index: true })
  email: string;

  @Prop()
  phone?: string;

  @Prop()
  mobileOperator?: string;

  // 10-digit unique identifier for following up on a request
  @Prop({ type: String, unique: true, sparse: true, index: true })
  digitalIdentifier?: string;

  // Official PIN hash (set only after final approval)
  @Prop()
  pinHash?: string;

  @Prop({
    type: String,
    enum: IdentityStatus,
    default: IdentityStatus.PENDING,
  })
  status: IdentityStatus;

  // --- Stored artifacts (paths relative to identity-service process cwd) ---
  @Prop()
  cinFrontPath?: string;

  @Prop()
  cinBackPath?: string;

  /** Passport data page (single image); used for OCR + face match when CIN front is not used */
  @Prop()
  passportPath?: string;

  @Prop()
  selfiePath?: string;

  @Prop()
  livenessVideoPath?: string;

  // --- Stored evaluation signals (staff-visible only in UI) ---
  @Prop()
  ocrScore?: number;

  @Prop()
  faceScore?: number;

  @Prop()
  livenessScore?: number;

  @Prop()
  decision?: string;

  @Prop({ type: Object, default: {} })
  verificationFlags?: Record<string, any>;

  @Prop({ type: String, index: true })
  userId?: string; // Linked user account ID (set after account creation)

  /** Last verification step reached (0–6) so follow-up login from another device can resume */
  @Prop({ type: Number, default: 0 })
  lastStep?: number;

  @Prop({
    type: {
      reason: String,
      message: String,
      requestedAt: Date,
      status: { type: String, enum: ['PENDING', 'DENIED'], default: 'PENDING' },
      processedAt: Date,
      processedBy: String,
    },
    required: false,
  })
  deletionRequest?: {
    reason: string;
    message?: string;
    requestedAt: Date;
    status: 'PENDING' | 'DENIED';
    processedAt?: Date;
    processedBy?: string;
  };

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
