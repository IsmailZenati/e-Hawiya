import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { IdentitiesModule } from '../identities/identities.module';
import { MailService } from '../mail/mail.service';

@Module({
  imports: [IdentitiesModule],
  controllers: [NotificationsController],
  providers: [MailService],
})
export class NotificationsModule {}
