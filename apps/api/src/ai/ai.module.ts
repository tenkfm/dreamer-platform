import { Global, Logger, Module } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
import { AiCostService } from './ai-cost.service';
import { AiUsageService } from './ai-usage.service';
import { AiLimitsService } from './limits/ai-limits.service';
import { KieCallbackController } from './kie/kie-callback.controller';
import { KieTasksService } from './kie/kie-tasks.service';
import { HttpKieClient, KIE_CLIENT, MockKieClient, type KieClient } from './kie/kie.client';
import { LLM_PROVIDERS, LlmService } from './llm/llm.service';
import type { LlmProvider } from './llm/llm.types';
import { MockLlmProvider } from './llm/mock.provider';
import { GeminiNativeProvider } from './llm/gemini-native.provider';
import { OpenAiCompatibleProvider } from './llm/openai-compatible.provider';
import { PromptService } from './prompts/prompt.service';

/** kie.ai's Gemini. `model` overrides KIE_LLM_MODEL (the eval compares models). */
export function kieProvider(
  config: AppConfigService,
  model = config.get('KIE_LLM_MODEL'),
): LlmProvider {
  if (config.get('KIE_LLM_PROTOCOL') === 'gemini')
    return new GeminiNativeProvider({
      name: 'kie',
      baseURL: config.get('KIE_LLM_BASE_URL'),
      apiKey: config.get('KIE_API_KEY'),
      model,
      streamFlag: 'body',
      thinkingLevel: config.get('LLM_REASONING_EFFORT'),
      timeoutMs: config.get('KIE_LLM_TIMEOUT_MS'),
    });
  return new OpenAiCompatibleProvider({
    name: 'kie',
    baseURL: config.get('KIE_LLM_BASE_URL'),
    apiKey: config.get('KIE_API_KEY'),
    model,
    structuredMode: config.get('KIE_LLM_STRUCTURED') === 'tools' ? 'tools' : 'jsonPrompt',
    reasoningEffort: config.get('LLM_REASONING_EFFORT'),
    timeoutMs: config.get('KIE_LLM_TIMEOUT_MS'),
  });
}

/** Google AI Studio. `model` overrides GEMINI_FALLBACK_MODEL. */
export function googleProvider(
  config: AppConfigService,
  model = config.get('GEMINI_FALLBACK_MODEL'),
): LlmProvider {
  return new OpenAiCompatibleProvider({
    name: 'google',
    baseURL: config.get('GOOGLE_AI_STUDIO_BASE_URL'),
    apiKey: config.get('GOOGLE_AI_STUDIO_API_KEY'),
    model,
    structuredMode: 'jsonSchema',
    reasoningEffort: config.get('LLM_REASONING_EFFORT'),
    timeoutMs: config.get('LLM_TIMEOUT_MS'),
  });
}

/**
 * Providers in order: LLM_PRIMARY first (Google by default), the other as the
 * fallback. Whatever is configured is used; with neither, the mock keeps local
 * development running (and production logs an error).
 */
export function llmProviders(config: AppConfigService): LlmProvider[] {
  const kie = config.warnIfMissing('LLM kie.ai', 'KIE_API_KEY', 'KIE_LLM_BASE_URL', 'KIE_LLM_MODEL')
    ? kieProvider(config)
    : null;
  const google = config.warnIfMissing(
    'LLM Google AI Studio',
    'GOOGLE_AI_STUDIO_API_KEY',
    'GEMINI_FALLBACK_MODEL',
  )
    ? googleProvider(config)
    : null;
  const ordered = config.get('LLM_PRIMARY') === 'kie' ? [kie, google] : [google, kie];
  const providers = ordered.filter((p): p is LlmProvider => p !== null);
  if (providers.length === 0) {
    if (config.isProduction)
      new Logger('AI').error('No LLM provider configured in production - using the mock');
    providers.push(new MockLlmProvider());
  }
  return providers;
}

/** kie.ai jobs client; the mock (local gradients) without a key. */
export function kieClient(config: AppConfigService): KieClient {
  if (!config.warnIfMissing('kie.ai tasks (images, voice)', 'KIE_API_KEY'))
    return new MockKieClient();
  return new HttpKieClient(config.get('KIE_BASE_URL'), config.get('KIE_API_KEY'));
}

@Global()
@Module({
  controllers: [KieCallbackController],
  providers: [
    KieTasksService,
    { provide: KIE_CLIENT, inject: [AppConfigService], useFactory: kieClient },
    AiUsageService,
    AiCostService,
    AiLimitsService,
    LlmService,
    PromptService,
    { provide: LLM_PROVIDERS, inject: [AppConfigService], useFactory: llmProviders },
  ],
  exports: [
    AiUsageService,
    AiCostService,
    AiLimitsService,
    LlmService,
    PromptService,
    KieTasksService,
    KIE_CLIENT,
  ],
})
export class AiModule {}
