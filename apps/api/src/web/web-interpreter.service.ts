import { Injectable, Logger } from '@nestjs/common';
import type { WebInterpretRequest, WebInterpretation, WebShare } from '@dreamer/shared';
import { z } from 'zod';
import { looksLikeCrisis } from '../ai/prompts/safety';
import { PromptService } from '../ai/prompts/prompt.service';
import { LlmService } from '../ai/llm/llm.service';
import { AppException } from '../common/errors/app-exception';
import { AppConfigService } from '../config/app-config.service';
import { EncryptionService } from '../crypto/encryption.service';
import { randomToken, sha256 } from '../crypto/tokens';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { TurnstileVerifier } from './turnstile.verifier';

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** What the model returns - one lens, three symbols (prompts/web-interpret). */
export const WebLlmOutputSchema = z.object({
  title: z.string().min(3).max(80),
  psychology: z
    .string()
    .refine((t) => words(t) >= 100 && words(t) <= 180, 'psychology must be 120-150 words'),
  symbols: z
    .array(z.object({ name: z.string().min(1).max(40), meaning: z.string().min(2).max(90) }))
    .length(3),
  safetyFlag: z.boolean(),
});
type WebLlmOutput = z.infer<typeof WebLlmOutputSchema>;

/** The stored result, encrypted: everything the share page may show (never the dream text). */
export type WebResult = Pick<WebLlmOutput, 'title' | 'symbols'> & { text: string };

const DAY_SEC = 26 * 3600;

export const deviceHashOf = (deviceId: string) => sha256(`web-device:${deviceId}`);

/**
 * The free web interpreter: one lens (Psychology) and three symbols for an
 * anonymous visitor, a few times a day per browser and per IP. Dream texts
 * and results are stored encrypted, like the app's, and deleted after 90 days.
 */
@Injectable()
export class WebInterpreterService {
  private readonly logger = new Logger(WebInterpreterService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly llm: LlmService,
    private readonly prompts: PromptService,
    private readonly crypto: EncryptionService,
    private readonly config: AppConfigService,
    private readonly turnstile: TurnstileVerifier,
  ) {}

  private dayKey(kind: 'device' | 'ip', id: string, now: Date): string {
    return `web:interpret:${kind}:${id.slice(0, 32)}:${now.toISOString().slice(0, 10)}`;
  }

  /** Free interpretations left today for this browser. */
  async remaining(deviceId: string, now = new Date()): Promise<number> {
    const used =
      Number(await this.redis.client.get(this.dayKey('device', deviceHashOf(deviceId), now))) || 0;
    return Math.max(0, this.config.get('WEB_INTERPRET_PER_DAY') - used);
  }

  async interpret(
    req: WebInterpretRequest,
    ip: string,
    now = new Date(),
  ): Promise<WebInterpretation> {
    await this.turnstile.verify(req.turnstileToken, ip);
    const deviceHash = deviceHashOf(req.deviceId);
    const keys = [
      {
        key: this.dayKey('device', deviceHash, now),
        max: this.config.get('WEB_INTERPRET_PER_DAY'),
      },
      {
        key: this.dayKey('ip', sha256(`web-ip:${ip}`), now),
        max: this.config.get('WEB_INTERPRET_PER_IP_PER_DAY'),
      },
    ];
    // Counted before the model is called, so parallel requests cannot slip past; refunded on failure.
    const counts = await Promise.all(keys.map(({ key }) => this.redis.client.incr(key)));
    await Promise.all(keys.map(({ key }) => this.redis.client.expire(key, DAY_SEC)));
    const refund = () => Promise.all(keys.map(({ key }) => this.redis.client.decr(key)));
    if (counts.some((count, i) => count > keys[i]!.max)) {
      await refund();
      throw new AppException('LIMIT_REACHED', 'That is all the free interpretations for today', {
        limit: 'web_interpretation',
        max: keys[0]!.max,
      });
    }

    const promptVersion = this.config.get('PROMPT_VERSION_WEB_INTERPRET');
    const prompt = this.prompts.render(
      'web-interpret',
      {
        feelings: req.emotions.length ? `In the dream they felt: ${req.emotions.join(', ')}.` : '',
        dream: req.text,
      },
      promptVersion,
    );
    let outcome;
    try {
      outcome = await this.llm.structured(prompt, WebLlmOutputSchema, 'web_interpretation', {
        kind: 'web_interpret',
      });
    } catch (error) {
      await refund();
      throw error;
    }
    const value = outcome.value;
    // The model reads context; the patterns only ever add the flag, never remove it.
    const safetyFlag = value.safetyFlag || looksLikeCrisis(req.text);
    const result: WebResult = {
      title: value.title,
      text: value.psychology,
      symbols: value.symbols,
    };
    const id = randomToken(8);
    await this.prisma.webInterpretation.create({
      data: {
        id,
        deviceHash,
        textEncrypted: this.crypto.encrypt(req.text),
        resultEncrypted: this.crypto.encrypt(JSON.stringify(result)),
        emotions: req.emotions,
        safetyFlag,
        provider: outcome.provider,
        model: outcome.model,
        promptVersion: `web-interpret/${promptVersion}`,
      },
    });
    this.logger.log(`Web interpretation ${id} by ${outcome.provider} in ${outcome.latencyMs} ms`);
    return {
      id,
      title: result.title,
      lens: 'psychology',
      text: result.text,
      symbols: safetyFlag ? [] : result.symbols,
      safetyFlag,
      remainingToday: Math.max(0, keys[0]!.max - counts[0]!),
    };
  }

  /** Makes the share link of an interpretation - only for the browser that asked for it. */
  async share(id: string, deviceId: string): Promise<WebShare> {
    const row = await this.prisma.webInterpretation.findUnique({ where: { id } });
    if (!row || row.deviceHash !== deviceHashOf(deviceId))
      throw new AppException('NOT_FOUND', 'Interpretation not found');
    if (row.safetyFlag) throw new AppException('CONFLICT', 'This interpretation cannot be shared');
    if (!row.sharedAt)
      await this.prisma.webInterpretation.update({ where: { id }, data: { sharedAt: new Date() } });
    return { url: `${this.config.get('WEB_SITE_URL')}/d/${id}` };
  }

  /** A shared interpretation for its public page, or null (unknown, not shared, expired). */
  async shared(id: string): Promise<WebResult | null> {
    if (!/^[\w-]{6,32}$/.test(id)) return null;
    const row = await this.prisma.webInterpretation.findUnique({ where: { id } });
    if (!row?.sharedAt || row.safetyFlag) return null;
    return JSON.parse(this.crypto.decrypt(row.resultEncrypted)) as WebResult;
  }
}
