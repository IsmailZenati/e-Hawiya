import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { IdentitiesController } from './identities.controller';
import { IdentitiesService } from './identities.service';
import { Identity, IdentitySchema } from './schemas/identity.schema';
import { Otp, OtpSchema } from './schemas/otp.schema';
import { CinRegistry, CinRegistrySchema } from './schemas/cin-registry.schema';
import { OtpService } from './otp.service';
import { OtpController } from './otp.controller';
import { AuditModule } from '../audit/audit.module';
import { CinRegistryController } from './cin-registry.controller';
import { CinRegistryService } from './cin-registry.service';
import { MailService } from '../mail/mail.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Identity.name, schema: IdentitySchema },
      { name: Otp.name, schema: OtpSchema },
      { name: CinRegistry.name, schema: CinRegistrySchema },
    ]),
    AuditModule,
    // We pass the secret explicitly when verifying tokens in the guard,
    // so this module does not need to configure JwtModule options at startup.
    JwtModule,
  ],
  controllers: [IdentitiesController, OtpController, CinRegistryController],
  providers: [IdentitiesService, OtpService, CinRegistryService, MailService],
  exports: [IdentitiesService],
})
export class IdentitiesModule {}
