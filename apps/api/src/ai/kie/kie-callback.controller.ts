import { Body, Controller, HttpCode, Post, Query } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { KieCallbackSchema, type KieCallback } from '@dreamer/shared';
import { Public } from '../../common/decorators/public.decorator';
import { AppException } from '../../common/errors/app-exception';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AppConfigService } from '../../config/app-config.service';
import { safeEqual } from '../../crypto/tokens';
import { KieTasksService } from './kie-tasks.service';

/**
 * kie.ai calls this when a task ends. It cannot send headers, so the secret
 * rides in the query (`?secret=`, added to KIE_CALLBACK_URL by the API).
 */
@Controller('webhooks/kie')
@Public()
@SkipThrottle()
export class KieCallbackController {
  constructor(
    private readonly tasks: KieTasksService,
    private readonly config: AppConfigService,
  ) {}

  @Post()
  @HttpCode(200)
  async receive(
    @Query('secret') secret: string | undefined,
    @Body(new ZodValidationPipe(KieCallbackSchema)) body: KieCallback,
  ): Promise<{ accepted: boolean }> {
    const expected = this.config.get('KIE_CALLBACK_SECRET');
    if (!expected || !secret || !safeEqual(secret, expected))
      throw new AppException('AUTH_REQUIRED', 'Invalid callback secret');
    // Unknown task (another environment's, or already deleted): 200, nothing to do.
    return { accepted: await this.tasks.onCallback(body.data.taskId) };
  }
}
