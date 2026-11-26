import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import type { LlmPrompt } from '../llm/llm.types';

/** apps/api/prompts, from src/ai/prompts (dev) and dist/ai/prompts (build) alike. */
export const PROMPTS_DIR = resolve(__dirname, '../../../prompts');

export type PromptName =
  | 'interpret'
  | 'interpret-main-lens'
  | 'library-symbol'
  | 'web-interpret'
  | 'kb-findings'
  | 'kb-dream-facts'
  | 'kb-dialogue-next'
  | 'kb-reading'
  | 'kb-sim-user'
  | 'kb-judge-relevance'
  | 'kb-findings-verify'
  | 'kb-dream-book'
  | 'kb-spiritual'
  | 'kb-symbol-psychology'
  | 'kb-hvdc';

export interface RenderedPrompt extends LlmPrompt {
  /** "interpret/v1" - written into every interpretation. */
  version: string;
}

/**
 * Versioned prompts as files: `prompts/<name>/<version>.md`, with a `---system---`
 * and a `---user---` section and `{{placeholders}}`. The active version comes
 * from env, so trying a new prompt is a new file and an env change - no code.
 * A missing file or a placeholder left unfilled fails loudly, never silently.
 */
@Injectable()
export class PromptService implements OnModuleInit {
  private readonly cache = new Map<string, { system: string; user: string }>();

  constructor(private readonly config: AppConfigService) {}

  /** Fail at boot, not at the first dream, when the configured version does not exist. */
  onModuleInit(): void {
    this.load('interpret', this.version());
    this.load('interpret-main-lens', this.version());
    this.load('web-interpret', this.config.get('PROMPT_VERSION_WEB_INTERPRET'));
  }

  version(): string {
    return this.config.get('PROMPT_VERSION_INTERPRET');
  }

  private load(name: PromptName, version: string) {
    const key = `${name}/${version}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const file = resolve(PROMPTS_DIR, name, `${version}.md`);
    if (!existsSync(file)) throw new Error(`Prompt ${key} not found at ${file}`);
    const text = readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const match = /---system---\s*([\s\S]*?)\s*---user---\s*([\s\S]*)$/.exec(text);
    if (!match?.[1] || !match[2])
      throw new Error(`Prompt ${key} needs a ---system--- and a ---user--- section`);
    const prompt = { system: match[1].trim(), user: match[2].trim() };
    this.cache.set(key, prompt);
    return prompt;
  }

  render(name: PromptName, vars: Record<string, string>, version = this.version()): RenderedPrompt {
    const template = this.load(name, version);
    const fill = (text: string) =>
      text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
        if (!(key in vars)) throw new Error(`Prompt ${name}/${version}: no value for {{${key}}}`);
        return vars[key] ?? '';
      });
    return {
      system: fill(template.system),
      user: fill(template.user).replace(/\n{3,}/g, '\n\n'),
      version: `${name}/${version}`,
    };
  }
}
