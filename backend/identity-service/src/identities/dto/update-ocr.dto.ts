import { IsString, IsOptional, MaxLength } from 'class-validator';

export class UpdateOcrDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  lastName?: string;
}
