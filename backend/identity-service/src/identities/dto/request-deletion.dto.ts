import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class RequestDeletionDto {
  @IsString()
  @IsNotEmpty()
  reason: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;
}
