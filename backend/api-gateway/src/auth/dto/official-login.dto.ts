import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class OfficialLoginDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{10}$/, { message: 'Digital identifier must be 10 digits' })
  digitalIdentifier: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{6}$/, { message: 'PIN must be 6 digits' })
  pin: string;
}

