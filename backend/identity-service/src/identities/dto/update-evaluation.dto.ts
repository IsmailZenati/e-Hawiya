import { IsNumber, IsOptional, IsString, IsObject } from 'class-validator';

export class UpdateEvaluationDto {
  @IsNumber()
  @IsOptional()
  ocrScore?: number;

  @IsNumber()
  @IsOptional()
  faceScore?: number;

  @IsNumber()
  @IsOptional()
  livenessScore?: number;

  @IsString()
  @IsOptional()
  decision?: string;

  @IsObject()
  @IsOptional()
  verificationFlags?: Record<string, any>;
}

