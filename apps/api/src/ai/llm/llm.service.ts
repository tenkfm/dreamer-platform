import { Inject, Injectable, Logger } from '@nestjs/common';
import type { AiKind } from '@prisma/client';
import type { ZodType } from 'zod';
import { AppException } from '../../common/errors/app-exception';
import { AiUsageService } from '../ai-usage.service';
import { LlmError, type LlmPrompt, type LlmProvider } from './llm.types';

/** Injection token: the providers in order - primary first, then the fallback. */
export const LLM_PROVIDERS = Symbol('LLM_PROVIDERS');

export interface CallContext {
  kind: AiKind;
  userId?: string | null;
  dreamId?: string | null;
}

export interface LlmOutcome<T> {
  value: T;
  provider: string;
  model: string;
  latencyMs: number;
  costUsd: number;
  usedFallback: boolean;
}

/** How many times one provider is asked when its answer does not match the schema. */
const INVALID_OUTPUT_ATTEMPTS = 2;

/**
 * Calls the LLM with the policy of docs/01: the primary provider (kie.ai),
 * one retry when the answer does not match the zod schema, then the fallback
 * (Google AI Studio) on any failure - timeout, 429, 5xx, network, invalid
 * output. Every attempt, failed or not, is recorded in AiUsage with its cost.
 */
@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);

  constructor(
    @Inject(LLM_PROVIDERS) private readonly providers: LlmProvider[],
    private readonly usage: AiUsageService,
  ) {}

  get primary(): LlmProvider {
    return this.providers[0]!;
  }

  async structured<T>(
    prompt: LlmPrompt,
    schema: ZodType<T>,
    toolName: string,
    ctx: CallContext,
  ): Promise<LlmOutcome<T>> {
    let spent = 0;
    const errors: string[] = [];
    for (const [index, provider] of this.providers.entries()) {
      for (let attempt = 1; attempt <= INVALID_OUTPUT_ATTEMPTS; attempt++) {
        try {
          const result = await provider.structured(prompt, schema, toolName);
          const parsed = schema.safeParse(result.value);
          if (!parsed.success) {
            const detail = parsed.error.issues
              .slice(0, 3)
              .map((i) => `${i.path.join('.')}: ${i.message}`)
              .join('; ');
            throw new LlmError(
              'invalid_output',
              `Output does not match the schema - ${detail}`,
              result.usage,
              result.latencyMs,
            );
          }
          spent += await this.usage.record({
            ...ctx,
            provider: provider.name,
            model: provider.model,
            usage: result.usage,
            latencyMs: result.latencyMs,
            success: true,
          });
          return {
            value: parsed.data,
            provider: provider.name,
            model: provider.model,
            latencyMs: result.latencyMs,
            costUsd: spent,
            usedFallback: index > 0,
          };
        } catch (error) {
          const failure =
            error instanceof LlmError ? error : new LlmError('unknown', (error as Error).message);
          spent += await this.usage.record({
            ...ctx,
            provider: provider.name,
            model: provider.model,
            usage: failure.usage,
            latencyMs: failure.latencyMs,
            success: false,
            errorCode: failure.failure,
          });
          errors.push(`${provider.name}#${attempt}: ${failure.failure}`);
          this.logger.warn(
            `LLM ${provider.name} attempt ${attempt} failed (${failure.failure}): ${failure.message}`,
          );
          // Only a malformed answer is worth asking the same provider again.
          if (failure.failure !== 'invalid_output') break;
        }
      }
    }
    throw new AppException(
      'PROVIDER_UNAVAILABLE',
      'The interpretation service is unavailable right now',
      { attempts: errors },
    );
  }

  /**
   * Streams plain text. If a provider fails midway the next one starts over;
   * `onRestart` tells the listener to drop what it received so far.
   */
  async stream(
    prompt: LlmPrompt,
    onDelta: (delta: string) => void,
    onRestart: () => void,
    ctx: CallContext,
  ): Promise<LlmOutcome<string>> {
    let emitted = false;
    for (const [index, provider] of this.providers.entries()) {
      try {
        if (emitted) onRestart();
        emitted = false;
        const result = await provider.stream(prompt, (delta) => {
          emitted = true;
          onDelta(delta);
        });
        const cost = await this.usage.record({
          ...ctx,
          provider: provider.name,
          model: provider.model,
          usage: result.usage,
          latencyMs: result.latencyMs,
          success: true,
        });
        return {
          value: result.value,
          provider: provider.name,
          model: provider.model,
          latencyMs: result.latencyMs,
          costUsd: cost,
          usedFallback: index > 0,
        };
      } catch (error) {
        const failure =
          error instanceof LlmError ? error : new LlmError('unknown', (error as Error).message);
        await this.usage.record({
          ...ctx,
          provider: provider.name,
          model: provider.model,
          usage: failure.usage,
          latencyMs: failure.latencyMs,
          success: false,
          errorCode: failure.failure,
        });
        this.logger.warn(
          `LLM stream ${provider.name} failed (${failure.failure}): ${failure.message}`,
        );
      }
    }
    throw new AppException(
      'PROVIDER_UNAVAILABLE',
      'The interpretation service is unavailable right now',
    );
  }
}
