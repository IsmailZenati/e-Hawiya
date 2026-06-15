import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class ChangeOfficialPinDto {
  @IsString()
  @IsNotEmpty()
  code: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'New PIN must be exactly 6 digits' })
  newPin: string;
}
