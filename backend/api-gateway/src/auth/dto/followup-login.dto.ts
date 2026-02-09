import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class FollowUpLoginDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{8}$/, { message: 'CIN number must be 8 digits' })
  cinNumber: string;

  @IsString()
  @IsNotEmpty()
  phone: string;

  @IsString()
  @IsNotEmpty()
  code: string;
}

