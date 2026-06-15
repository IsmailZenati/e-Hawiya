import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class AccountDeletionRequestDto {
  @IsString()
  @IsNotEmpty()
  reasonPreset: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;
}
