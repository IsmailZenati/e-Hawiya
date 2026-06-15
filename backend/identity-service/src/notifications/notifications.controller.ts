import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { ConfigService } from '@nestjs/config';
import { Public } from '../common/decorators/public.decorator';
import { IdentitiesService } from '../identities/identities.service';
import { MailService } from '../mail/mail.service';

class OfficialCredentialsDto {
  @IsEmail()
  to: string;

  @IsString()
  @Matches(/^\d{8}$/)
  cinNumber: string;

  @IsString()
  @Matches(/^\d{10}$/)
  digitalIdentifier: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{6}$/)
  pin?: string;

  @IsIn(['approval', 'pin_reset'])
  variant: 'approval' | 'pin_reset';
}

class DeletionRequestDto {
  @IsString()
  @IsNotEmpty()
  identityId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;

  @IsOptional()
  @IsString()
  actorId?: string;
}

@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly config: ConfigService,
    private readonly identitiesService: IdentitiesService,
    private readonly mailService: MailService,
  ) {}

  private assertInternalSecret(secret?: string): void {
    const expected = this.config.get<string>('INTERNAL_API_SECRET')?.trim();
    if (!expected || secret !== expected) {
      throw new UnauthorizedException('Invalid internal API secret');
    }
  }

  @Post('official-credentials')
  @Public()
  @HttpCode(HttpStatus.OK)
  async sendOfficialCredentials(
    @Body() dto: OfficialCredentialsDto,
    @Headers('x-internal-secret') secret?: string,
  ) {
    this.assertInternalSecret(secret);
    const sent = await this.mailService.sendOfficialCredentialsEmail({
      to: dto.to,
      cinNumber: dto.cinNumber,
      digitalIdentifier: dto.digitalIdentifier,
      pin: dto.pin,
      variant: dto.variant,
    });
    return { success: sent, message: sent ? 'Email sent.' : 'Email could not be sent (SMTP).' };
  }

  @Post('deletion-request')
  @Public()
  @HttpCode(HttpStatus.OK)
  async requestDeletion(
    @Body() dto: DeletionRequestDto,
    @Headers('x-internal-secret') secret?: string,
  ) {
    this.assertInternalSecret(secret);
    const updated = await this.identitiesService.requestDeletion(
      dto.identityId,
      dto.reason,
      dto.message,
      dto.actorId,
    );
    return {
      success: true,
      identityId: updated._id.toString(),
      deletionRequest: updated.deletionRequest,
    };
  }
}
