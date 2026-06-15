import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class IdentityApprovedInternalDto {
  @IsString()
  @Matches(/^\d{8}$/)
  cinNumber: string;
}
