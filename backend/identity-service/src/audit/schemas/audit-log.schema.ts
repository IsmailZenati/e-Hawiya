import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type AuditLogDocument = AuditLog & Document;

@Schema({ timestamps: true })
export class AuditLog {
  @Prop({ required: true })
  action: string;

  @Prop({ type: String, default: null })
  actorId: string | null;

  @Prop({ required: true })
  path: string;

  @Prop({ type: Object, default: {} })
  details: Record<string, any>;

  @Prop({ required: true, default: Date.now })
  timestamp: Date;
}

export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);
