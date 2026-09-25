import { Controller, Get, Param, Post, Query, Res } from '@nestjs/common';
import { AudioQuerySchema, type AudioQuery, type DreamAudio } from '@dreamer/shared';
import type { Response } from 'express';
import { AiLimitsService } from '../ai/limits/ai-limits.service';
import { Attested } from '../attest/attested';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { UserRateLimit } from '../common/rate-limit/user-rate-limit';
import { AppException } from '../common/errors/app-exception';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { DreamId } from '../dreams/dreams.controller';
import { DreamsService } from '../dreams/dreams.service';
import { RequiresPremium } from '../subscriptions/requires-premium';
import { DreamAudioService } from './dream-audio.service';
import { TtsService } from './tts.service';

@Controller('dreams')
export class AudioController {
  constructor(
    private readonly dreams: DreamsService,
    private readonly audio: DreamAudioService,
    private readonly tts: TtsService,
    private readonly limits: AiLimitsService,
  ) {}

  private unavailable(): AppException {
    return new AppException('TTS_UNAVAILABLE', 'Voice is not available right now');
  }

  /** The voice-over of a lens. The main one is prepared ahead of time; others after a POST. */
  @Get(':id/audio')
  async get(
    @CurrentUser() user: AuthUser,
    @Param('id', DreamId) id: string,
    @Query(new ZodValidationPipe(AudioQuerySchema)) { lens }: AudioQuery,
  ): Promise<DreamAudio> {
    const dream = await this.dreams.detail(user.id, id);
    const row = await this.audio.row(id, lens);
    if (row) return this.audio.toDto(row);
    if (!this.tts.available) throw this.unavailable();
    // The main lens is on its way (queued after the interpretation).
    if (lens === dream.mainLens && dream.status === 'ready' && !dream.interpretation?.safetyFlag)
      return { lens, status: 'pending', url: null, durationSec: null, wordTimings: [] };
    throw new AppException('NOT_FOUND', 'This lens has not been voiced - POST to ask for it');
  }

  /**
   * Asks for a lens to be voiced: 200 when it already is (free), 202 while it is
   * being made. A new voice-over of an alternative lens counts against the day.
   */
  @Attested()
  @Post(':id/audio')
  @RequiresPremium()
  @UserRateLimit({ name: 'audio:request', limit: 20, windowSec: 60 })
  async request(
    @CurrentUser() user: AuthUser,
    @Param('id', DreamId) id: string,
    @Query(new ZodValidationPipe(AudioQuerySchema)) { lens }: AudioQuery,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DreamAudio> {
    const dream = await this.dreams.detail(user.id, id);
    if (!this.tts.available) throw this.unavailable();
    const cached = await this.audio.cached(id, lens);
    if (cached) {
      res.status(cached.status === 'ready' ? 200 : 202);
      return this.audio.toDto(cached);
    }
    const alternative = lens !== dream.mainLens;
    if (alternative) await this.limits.consume(user.id, 'tts_alt_per_day');
    try {
      const row = await this.audio.prepare(id, lens);
      res.status(row.status === 'ready' ? 200 : 202);
      if (row.status === 'failed') throw this.unavailable();
      return this.audio.toDto(row);
    } catch (error) {
      if (alternative) await this.limits.refund(user.id, 'tts_alt_per_day');
      if (error instanceof AppException) throw error;
      throw this.unavailable();
    }
  }
}
