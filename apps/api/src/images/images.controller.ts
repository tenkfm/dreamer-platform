import { Controller, HttpCode, Param, Post } from '@nestjs/common';
import type { DreamDetail } from '@dreamer/shared';
import { AiLimitsService } from '../ai/limits/ai-limits.service';
import { Attested } from '../attest/attested';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { UserRateLimit } from '../common/rate-limit/user-rate-limit';
import { DreamId } from '../dreams/dreams.controller';
import { DreamsService } from '../dreams/dreams.service';
import { RequiresPremium } from '../subscriptions/requires-premium';
import { DreamImageService } from './dream-image.service';

@Controller('dreams')
export class ImagesController {
  constructor(
    private readonly dreams: DreamsService,
    private readonly images: DreamImageService,
    private readonly limits: AiLimitsService,
  ) {}

  /** 202 with the dream: its image is the new version, pending. */
  @Attested()
  @Post(':id/image/regenerate')
  @HttpCode(202)
  @RequiresPremium()
  @UserRateLimit({ name: 'images:regenerate', limit: 5, windowSec: 60 })
  async regenerate(
    @CurrentUser() user: AuthUser,
    @Param('id', DreamId) id: string,
  ): Promise<DreamDetail> {
    await this.dreams.detail(user.id, id); // 404 unless the user's
    await this.limits.consume(user.id, 'image_regen_per_day');
    try {
      await this.images.regenerate(id);
    } catch (error) {
      // Nothing was generated - the day's count is not spent.
      await this.limits.refund(user.id, 'image_regen_per_day');
      throw error;
    }
    return this.dreams.detail(user.id, id);
  }
}
