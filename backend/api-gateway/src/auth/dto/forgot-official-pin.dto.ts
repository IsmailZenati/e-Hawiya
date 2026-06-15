import { IsEmail } from 'class-validator';

export class ForgotOfficialPinDto {
  @IsEmail()
  email: string;
}
