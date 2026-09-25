import { Global, Logger, Module } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
import { AiUsageService } from './ai-usage.service';
import { LLM_PROVIDERS, LlmService } from './llm/llm.service';
import type { LlmProvider } from './llm/llm.types';
import { MockLlmProvider } from './llm/mock.provider';
import { OpenAiCompatibleProvider } from './llm/openai-compatible.provider';
import { PromptService } from './prompts/prompt.service';

/**
 * Providers in order: kie.ai (primary), Google AI Studio (fallback). Whatever
 * is configured is used; with neither, the mock keeps local development
 * running (and production logs an error).
 */
export function llmProviders(config: AppConfigService): LlmProvider[] {
  const providers: LlmProvider[] = [];
  const reasoningEffort = config.get('LLM_REASONING_EFFORT');
  const timeoutMs = config.get('LLM_TIMEOUT_MS');
  if (config.warnIfMissing('LLM kie.ai', 'KIE_API_KEY', 'KIE_LLM_BASE_URL', 'KIE_LLM_MODEL')) {
    providers.push(
      new OpenAiCompatibleProvider({
        name: 'kie',
        baseURL: config.get('KIE_LLM_BASE_URL'),
        apiKey: config.get('KIE_API_KEY'),
        model: config.get('KIE_LLM_MODEL'),
        structuredMode: config.get('KIE_LLM_STRUCTURED') === 'tools' ? 'tools' : 'jsonPrompt',
        reasoningEffort,
        timeoutMs,
      }),
    );
  }
  if (
    config.warnIfMissing(
      'LLM Google AI Studio (fallback)',
      'GOOGLE_AI_STUDIO_API_KEY',
      'GEMINI_FALLBACK_MODEL',
    )
  ) {
    providers.push(
      new OpenAiCompatibleProvider({
        name: 'google',
        baseURL: config.get('GOOGLE_AI_STUDIO_BASE_URL'),
        apiKey: config.get('GOOGLE_AI_STUDIO_API_KEY'),
        model: config.get('GEMINI_FALLBACK_MODEL'),
        structuredMode: 'jsonSchema',
        reasoningEffort,
        timeoutMs,
      }),
    );
  }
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
    LlmService,
    PromptService,
    { provide: LLM_PROVIDERS, inject: [AppConfigService], useFactory: llmProviders },
  ],
  exports: [AiUsageService, LlmService, PromptService],
})
export class AiModule {}
