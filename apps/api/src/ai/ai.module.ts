import { Global, Logger, Module } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
import { AiCostService } from './ai-cost.service';
import { AiUsageService } from './ai-usage.service';
import { AiLimitsService } from './limits/ai-limits.service';
import { LLM_PROVIDERS, LlmService } from './llm/llm.service';
import type { LlmProvider } from './llm/llm.types';
import { MockLlmProvider } from './llm/mock.provider';
import { OpenAiCompatibleProvider } from './llm/openai-compatible.provider';
import { PromptService } from './prompts/prompt.service';

/** kie.ai - the primary. `model` overrides KIE_LLM_MODEL (the eval compares models). */
export function kieProvider(
  config: AppConfigService,
  model = config.get('KIE_LLM_MODEL'),
): LlmProvider {
  return new OpenAiCompatibleProvider({
    name: 'kie',
    baseURL: config.get('KIE_LLM_BASE_URL'),
    apiKey: config.get('KIE_API_KEY'),
    model,
    structuredMode: config.get('KIE_LLM_STRUCTURED') === 'tools' ? 'tools' : 'jsonPrompt',
    reasoningEffort: config.get('LLM_REASONING_EFFORT'),
    timeoutMs: config.get('LLM_TIMEOUT_MS'),
  });
}

/** Google AI Studio - the fallback. `model` overrides GEMINI_FALLBACK_MODEL. */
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
 * Providers in order: kie.ai (primary), Google AI Studio (fallback). Whatever
 * is configured is used; with neither, the mock keeps local development
 * running (and production logs an error).
 */
export function llmProviders(config: AppConfigService): LlmProvider[] {
  const providers: LlmProvider[] = [];
  if (config.warnIfMissing('LLM kie.ai', 'KIE_API_KEY', 'KIE_LLM_BASE_URL', 'KIE_LLM_MODEL'))
    providers.push(kieProvider(config));
  if (
    config.warnIfMissing(
      'LLM Google AI Studio (fallback)',
      'GOOGLE_AI_STUDIO_API_KEY',
      'GEMINI_FALLBACK_MODEL',
    )
  )
    providers.push(googleProvider(config));
  if (providers.length === 0) {
    if (config.isProduction)
      new Logger('AI').error('No LLM provider configured in production - using the mock');
    providers.push(new MockLlmProvider());
  }
  return providers;
}

@Global()
@Module({
  providers: [
    AiUsageService,
    AiCostService,
    AiLimitsService,
    LlmService,
    PromptService,
    { provide: LLM_PROVIDERS, inject: [AppConfigService], useFactory: llmProviders },
  ],
  exports: [AiUsageService, AiCostService, AiLimitsService, LlmService, PromptService],
})
export class AiModule {}
