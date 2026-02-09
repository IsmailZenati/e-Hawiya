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

const LIVENESS_SERVICE_URL = process.env.LIVENESS_SERVICE_URL || 'http://localhost:8005';

@Controller('api/liveness')
export class LivenessProxyController {
  private readonly logger = new Logger(LivenessProxyController.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post('liveness/verify')
  @UseInterceptors(FileInterceptor('file'))
  async livenessVerify(
    @UploadedFile() file: { buffer: Buffer; originalname?: string; size?: number } | undefined,
    @Req() req: RawBodyRequest<Request>,
  ) {
    const baseUrl = this.config.get<string>('LIVENESS_SERVICE_URL') || LIVENESS_SERVICE_URL;
    const url = `${baseUrl.replace(/\/$/, '')}/liveness/verify`;
    this.logger.log(`Proxying POST /api/liveness/liveness/verify -> ${url} (file: ${file?.originalname}, size: ${file?.size})`);

    if (!file?.buffer) {
      this.logger.warn('No file in request');
      return { is_live: false, liveness_score: 0, task_id: null };
    }

    const form = new FormData();
    form.append('file', file.buffer, { filename: file.originalname || 'video.webm' });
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
