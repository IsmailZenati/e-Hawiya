import { IsString, IsNotEmpty, IsDateString, Matches } from 'class-validator';

export class CreateIdentityDto {
  @IsString()
  @IsNotEmpty()
  firstName: string;

  @IsString()
  @IsNotEmpty()
  lastName: string;

  @IsDateString()
  @IsNotEmpty()
  dob: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{8}$/, { message: 'CIN number must be 8 digits' })
  cinNumber: string;
}
