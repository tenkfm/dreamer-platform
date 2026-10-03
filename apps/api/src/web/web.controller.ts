import { Body, Controller, Get, HttpCode, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  WebEventRequestSchema,
  WebInterpretRequestSchema,
  WebLeadRequestSchema,
  WebShareRequestSchema,
  type WebConfig,
  type WebEventRequest,
  type WebInterpretation,
  type WebInterpretRequest,
  type WebLeadRequest,
  type WebShare,
} from '@dreamer/shared';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { AnalyticsService } from '../analytics/analytics.service';
import { Public } from '../common/decorators/public.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AppConfigService } from '../config/app-config.service';
import { BrowserService } from '../share/browser.service';
import { RedisService } from '../redis/redis.service';
import { TurnstileVerifier } from './turnstile.verifier';
import { WebInterpreterService, deviceHashOf } from './web-interpreter.service';
import { WebLeadsService } from './web-leads.service';
import { WebProxyGuard, visitorIp } from './web-proxy.guard';
import { OG_SIZE, shareCardOgHtml, sharePageHtml } from './web-share.page';

const ShareId = new ZodValidationPipe(z.string().regex(/^[\w-]{6,32}$/));
const CARD_TTL_SEC = 7 * 24 * 3600;

const NOT_FOUND_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Dream not found | Mooncatch</title></head><body style="font-family:system-ui,sans-serif;background:#eef4fb;color:#1e2a4a;text-align:center;padding:80px 22px"><h1 style="font-weight:500">This dream drifted away</h1><p>The link expired or was never shared.</p><p><a href="/dream-interpreter" style="color:#3f5e9c">Interpret your own dream</a></p></body></html>`;

/**
 * The free web interpreter of dreamerapp.io, reached through the site's proxy
 * only (WebProxyGuard). Public: the visitor has no account.
 */
@Public()
@SkipThrottle()
@UseGuards(WebProxyGuard)
@Controller('web')
export class WebController {
  constructor(
    private readonly interpreter: WebInterpreterService,
    private readonly leads: WebLeadsService,
    private readonly analytics: AnalyticsService,
    private readonly turnstile: TurnstileVerifier,
    private readonly browser: BrowserService,
    private readonly redis: RedisService,
    private readonly config: AppConfigService,
  ) {}

  @Get('config')
  webConfig(): WebConfig {
    return {
      turnstileSiteKey: (this.turnstile.enabled && this.config.get('TURNSTILE_SITE_KEY')) || null,
      dailyLimit: this.config.get('WEB_INTERPRET_PER_DAY'),
    };
  }

  @Post('interpret')
  @HttpCode(200)
  interpret(
    @Body(new ZodValidationPipe(WebInterpretRequestSchema)) body: WebInterpretRequest,
    @Req() req: Request,
  ): Promise<WebInterpretation> {
    return this.interpreter.interpret(body, visitorIp(req));
  }

  @Post('interpretations/:id/share')
  @HttpCode(200)
  share(
    @Param('id', ShareId) id: string,
    @Body(new ZodValidationPipe(WebShareRequestSchema)) body: { deviceId: string },
  ): Promise<WebShare> {
    return this.interpreter.share(id, body.deviceId);
  }

  @Post('leads')
  @HttpCode(200)
  async lead(
    @Body(new ZodValidationPipe(WebLeadRequestSchema)) body: WebLeadRequest,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    await this.leads.leave(body, visitorIp(req));
    return { ok: true };
  }

  /** Funnel events of the site, sent on to PostHog under an anonymous device id. */
  @Post('events')
  @HttpCode(204)
  event(@Body(new ZodValidationPipe(WebEventRequestSchema)) body: WebEventRequest): void {
    const who = `web_${deviceHashOf(body.deviceId).slice(0, 24)}`;
    const { platform } = body;
    switch (body.event) {
      case 'interpret_submit':
      case 'result_view':
        this.analytics.capture(who, body.event, { platform });
        break;
      case 'locked_lens_click':
        this.analytics.capture(who, body.event, { platform, locked: body.locked });
        break;
      case 'appstore_click':
      case 'email_submit':
        this.analytics.capture(who, body.event, { platform, cta: body.cta });
        break;
    }
  }

  /** The public page of a shared interpretation (dreamerapp.io/d/<id>). */
  @Get('share/:id')
  async sharePage(@Param('id') id: string, @Res() res: Response): Promise<void> {
    const result = await this.interpreter.shared(id);
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    if (!result) {
      res.status(404).type('html').send(NOT_FOUND_PAGE);
      return;
    }
    res
      .setHeader('Cache-Control', 'public, max-age=300')
      .type('html')
      .send(
        sharePageHtml(
          id,
          result,
          this.config.get('WEB_SITE_URL'),
          this.config.get('APP_STORE_URL'),
        ),
      );
  }

  /** Its Open Graph image, rendered once and kept a week. */
  @Get('share/:id/card.png')
  async shareCard(@Param('id') id: string, @Res() res: Response): Promise<void> {
    const result = await this.interpreter.shared(id);
    if (!result) {
      res.status(404).end();
      return;
    }
    const key = `web:card:${id}`;
    let png = await this.redis.client.getBuffer(key);
    if (!png) {
      png = await this.browser.screenshot(shareCardOgHtml(result), OG_SIZE.width, OG_SIZE.height);
      await this.redis.client.set(key, png, 'EX', CARD_TTL_SEC);
    }
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Robots-Tag', 'noindex');
    res.type('png').send(png);
  }
}
