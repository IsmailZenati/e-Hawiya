import { IsEmail, IsOptional, IsString, Matches } from 'class-validator';

export class UpdateContactDto {
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9]{8,15}$/, { message: 'Phone must be 8–15 digits (optional leading +)' })
  phone?: string;
}
