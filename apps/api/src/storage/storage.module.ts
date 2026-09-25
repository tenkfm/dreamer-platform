import { join } from 'node:path';
import {
  Controller,
  Get,
  Global,
  Inject,
  Logger,
  Module,
  NotFoundException,
  Param,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { API_PREFIX } from '../common/api-prefix';
import { Public } from '../common/decorators/public.decorator';
import { AppConfigService } from '../config/app-config.service';
import { LocalStorage } from './local.storage';
import { OBJECT_STORAGE, type ObjectStorage } from './object-storage';
import { R2Storage } from './r2.storage';

/**
 * Serves files of the local development storage. Only mounted outside
 * production and only answers while R2 is not configured.
 */
@Public()
@Controller('dev/media')
export class DevMediaController {
  constructor(@Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage) {}

  /** The local stand-in of a presigned PUT (recordings uploaded by the app in development). */
  @Put('*path')
  async upload(
    @Param('path') path: string[] | string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    if (!(this.storage instanceof LocalStorage)) throw new NotFoundException();
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const key = Array.isArray(path) ? path.join('/') : path;
    await this.storage.put(key, Buffer.concat(chunks));
    res.status(200).end();
  }

  @Get('*path')
  async file(@Param('path') path: string[] | string, @Res() res: Response): Promise<void> {
    if (!(this.storage instanceof LocalStorage)) throw new NotFoundException();
    const key = Array.isArray(path) ? path.join('/') : path;
    const body = await this.storage.get(key);
    if (!body) throw new NotFoundException();
    const type = key.endsWith('.png')
      ? 'image/png'
      : key.endsWith('.mp3')
        ? 'audio/mpeg'
        : key.endsWith('.webp')
          ? 'image/webp'
          : 'application/octet-stream';
    res.type(type).send(body);
  }
}

@Global()
@Module({
  controllers: process.env.NODE_ENV === 'production' ? [] : [DevMediaController],
  providers: [
    {
      provide: OBJECT_STORAGE,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService): ObjectStorage => {
        if (
          config.warnIfMissing(
            'Storage (R2)',
            'R2_ENDPOINT',
            'R2_ACCESS_KEY_ID',
            'R2_SECRET_ACCESS_KEY',
            'R2_BUCKET',
          )
        ) {
          return new R2Storage({
            endpoint: config.get('R2_ENDPOINT'),
            accessKeyId: config.get('R2_ACCESS_KEY_ID'),
            secretAccessKey: config.get('R2_SECRET_ACCESS_KEY'),
            bucket: config.get('R2_BUCKET'),
            publicBaseUrl: config.get('R2_PUBLIC_BASE_URL'),
            signedUrlTtlSec: config.get('R2_SIGNED_URL_TTL_SECONDS'),
          });
        }
        if (config.isProduction) new Logger('Storage').error('R2 is not configured in production');
        // Served by DevMediaController, which lives under the API prefix like every route.
        return new LocalStorage(
          join(process.cwd(), '.storage'),
          `${config.get('APP_URL')}/${API_PREFIX}`,
        );
      },
    },
  ],
  exports: [OBJECT_STORAGE],
})
export class StorageModule {}
