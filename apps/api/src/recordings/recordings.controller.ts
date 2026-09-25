import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  RecordingUploadRequestSchema,
  type RecordingUpload,
  type RecordingUploadRequest,
  type Transcript,
} from '@dreamer/shared';
import { Attested } from '../attest/attested';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { AppException } from '../common/errors/app-exception';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { RecordingsService } from './recordings.service';

const RecordingId = new ParseUUIDPipe({
  exceptionFactory: () => new AppException('NOT_FOUND', 'Recording not found'),
});

@Controller('recordings')
export class RecordingsController {
  constructor(private readonly recordings: RecordingsService) {}

  @Attested()
  @Post('upload-url')
  @HttpCode(201)
  uploadUrl(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(RecordingUploadRequestSchema)) body: RecordingUploadRequest,
  ): Promise<RecordingUpload> {
    return this.recordings.uploadUrl(user.id, body);
  }

  @Attested()
  @Post(':id/transcribe')
  @HttpCode(200)
  transcribe(
    @CurrentUser() user: AuthUser,
    @Param('id', RecordingId) id: string,
  ): Promise<Transcript> {
    return this.recordings.transcribe(user.id, id);
  }
}
