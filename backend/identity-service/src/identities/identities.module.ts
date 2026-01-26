import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { IdentitiesController } from './identities.controller';
import { IdentitiesService } from './identities.service';
import { Identity, IdentitySchema } from './schemas/identity.schema';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Identity.name, schema: IdentitySchema }]),
    AuditModule,
    // We pass the secret explicitly when verifying tokens in the guard,
    // so this module does not need to configure JwtModule options at startup.
    JwtModule,
  ],
  controllers: [IdentitiesController],
  providers: [IdentitiesService],
  exports: [IdentitiesService],
})
export class IdentitiesModule {}
