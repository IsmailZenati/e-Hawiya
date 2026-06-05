import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, IsObject } from 'class-validator';

export class UpdateEvaluationDto {
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  ocrScore?: number;

  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  faceScore?: number;

  @Type(() => Number)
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

