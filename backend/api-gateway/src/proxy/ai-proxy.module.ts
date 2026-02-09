import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { FaceProxyController } from './ai-proxy.controller';
import { LivenessProxyController } from './liveness-proxy.controller';

@Module({
  imports: [
    ConfigModule,
    HttpModule.register({
      timeout: 30000,
      maxRedirects: 0,
    }),
  ],
  controllers: [FaceProxyController, LivenessProxyController],
})
export class AiProxyModule {}
