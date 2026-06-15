import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UserDocument = User & Document & {
  createdAt?: Date;
  updatedAt?: Date;
};

export enum UserRole {
  ADMIN = 'admin',
  OPERATOR = 'operator',
  AUDITOR = 'auditor',
  LOGGER = 'logger',
  USER = 'user',
}

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, index: true })
  email: string;

  @Prop({ required: true })
  passwordHash: string;

  // Mobile ID request login (CIN + phone + OTP)
  @Prop({ type: String, unique: true, sparse: true, index: true })
  cinNumber?: string;

  @Prop()
  phone?: string;

  // 10-digit digital identifier for official login
  @Prop({ type: String, unique: true, sparse: true, index: true })
  digitalIdentifier?: string;

  // PIN hash for official login (set upon final approval)
  @Prop()
  pinHash?: string;

  /** Last issued PIN (admin support / demo only — not stored in production CNI systems) */
  @Prop()
  officialPinLastIssued?: string;

  @Prop({ type: [String], enum: UserRole, default: [UserRole.USER] })
  roles: UserRole[];

  @Prop({ default: true })
  isActive: boolean;
}

export const UserSchema = SchemaFactory.createForClass(User);
