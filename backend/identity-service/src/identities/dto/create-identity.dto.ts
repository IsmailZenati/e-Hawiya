import { IsString, IsNotEmpty, IsDateString, Matches, IsEmail, IsOptional } from 'class-validator';

export class CreateIdentityDto {
  @IsString()
  @IsOptional()
  firstName?: string;

  @IsString()
  @IsOptional()
  lastName?: string;

  @IsDateString()
  @IsNotEmpty()
  dob: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{8}$/, { message: 'CIN number must be 8 digits' })
  cinNumber: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsOptional()
  phone?: string;
}
