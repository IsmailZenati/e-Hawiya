import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type CinRegistryDocument = CinRegistry & Document;

@Schema({ timestamps: true })
export class CinRegistry {
  @Prop({ required: true, unique: true, index: true })
  cinNumber: string;
}

export const CinRegistrySchema = SchemaFactory.createForClass(CinRegistry);

