import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type OtpDocument = Otp & Document;

@Schema({ timestamps: true })
export class Otp {
  /** Phone verification (Mobile ID step 2) */
  @Prop()
  phone?: string;

  /** Email verification (PIN change, etc.) */
  @Prop({ lowercase: true })
  email?: string;

  @Prop({ default: 'phone_verify' })
  purpose?: string;

  @Prop({ required: true })
  otpHash: string;

  @Prop({ required: true })
  expiresAt: Date;

  @Prop({ default: false })
  verified: boolean;
}

export const OtpSchema = SchemaFactory.createForClass(Otp);

// Automatically delete expired OTPs
OtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

