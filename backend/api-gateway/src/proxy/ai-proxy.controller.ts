import {
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
  Req,
  RawBodyRequest,
  Logger,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { HttpService } from '@nestjs/axios';
import { Public } from '../common/decorators/public.decorator';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import * as FormData from 'form-data';
import { Request } from 'express';

const FACE_SERVICE_URL = process.env.FACE_SERVICE_URL || 'http://localhost:8004';

@Controller('api/face')
export class FaceProxyController {
  private readonly logger = new Logger(FaceProxyController.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post('face/embed')
  @UseInterceptors(FileInterceptor('file'))
  async faceEmbed(
    @UploadedFile() file: { buffer: Buffer; originalname?: string; size?: number } | undefined,
    @Req() req: RawBodyRequest<Request>,
  ) {
    this.logger.log('Face proxy: POST /api/face/face/embed received');
    const baseUrl = this.config.get<string>('FACE_SERVICE_URL') || FACE_SERVICE_URL;
    const url = `${baseUrl.replace(/\/$/, '')}/face/embed`;
    this.logger.log(`Proxying -> ${url} (file: ${file?.originalname ?? 'none'}, size: ${file?.size ?? 0})`);

    if (!file?.buffer) {
      this.logger.warn('No file in request');
      return { embedding: [], face_detected: false, embedding_dim: 512, model: '', version: '' };
    }

    const form = new FormData();
    form.append('file', file.buffer, { filename: file.originalname || 'image.jpg' });
    const query = req.url?.split('?')[1];
    const fullUrl = query ? `${url}?${query}` : url;
    const response = await firstValueFrom(
      this.httpService.post(fullUrl, form, {
        headers: form.getHeaders(),
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
      }),
    );
    return response.data;
  }
}
