import { IsEnum, IsString, IsOptional, IsNotEmpty } from 'class-validator';
import { IdentityStatus } from '../schemas/identity.schema';

export class UpdateStatusDto {
  @IsEnum(IdentityStatus)
  @IsNotEmpty()
  status: IdentityStatus;

  @IsString()
  @IsOptional()
  reason?: string;

  @IsString()
  @IsOptional()
  rulesVersion?: string;
}
