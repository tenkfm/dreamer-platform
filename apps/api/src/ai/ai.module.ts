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
import { EMBEDDING_PROVIDER, EmbeddingService } from './embeddings/embedding.service';
import type { EmbeddingProvider } from './embeddings/embedding.types';
import { GoogleEmbeddingProvider } from './embeddings/google-embedding.provider';
import { MockEmbeddingProvider } from './embeddings/mock-embedding.provider';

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

/** Embeddings for the knowledge base; the deterministic mock without a key and a model. */
export function embeddingProvider(config: AppConfigService): EmbeddingProvider {
  if (!config.warnIfMissing('Embeddings', 'GOOGLE_AI_STUDIO_API_KEY', 'EMBEDDING_MODEL'))
    return new MockEmbeddingProvider();
  return new GoogleEmbeddingProvider({
    baseURL: config.get('EMBEDDING_BASE_URL'),
    apiKey: config.get('GOOGLE_AI_STUDIO_API_KEY')!,
    model: config.get('EMBEDDING_MODEL')!,
    dim: config.get('EMBEDDING_DIM'),
    timeoutMs: config.get('EMBEDDING_TIMEOUT_MS'),
  });
}

/** The LLM of the knowledge base dialogue (BE-17): its decisions and the reading. */
export const KB_LLM = Symbol('KB_LLM');

/**
 * KB_LLM_MODEL on Google first, then the other providers; without it the same
 * providers as the interpretation (so a test that replaces those replaces both).
 */
export function kbLlm(
  config: AppConfigService,
  providers: LlmProvider[],
  usage: AiUsageService,
): LlmService {
  const model = config.get('KB_LLM_MODEL');
  if (!model || !config.get('GOOGLE_AI_STUDIO_API_KEY')) return new LlmService(providers, usage);
  return new LlmService(
    [googleProvider(config, model), ...providers.filter((p) => p.name !== 'google')],
    usage,
  );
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
    EmbeddingService,
    { provide: EMBEDDING_PROVIDER, inject: [AppConfigService], useFactory: embeddingProvider },
    {
      provide: KB_LLM,
      inject: [AppConfigService, LLM_PROVIDERS, AiUsageService],
      useFactory: kbLlm,
    },
  ],
  exports: [
    AiUsageService,
    AiCostService,
    AiLimitsService,
    LlmService,
    PromptService,
    EmbeddingService,
    KB_LLM,
    KieTasksService,
    KIE_CLIENT,
  ],
})
export class AiModule {}
