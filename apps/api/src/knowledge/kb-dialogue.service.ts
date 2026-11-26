import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  KB_CONDITIONS,
  KB_TOPICS,
  LIBRARY_CONTENT,
  kbOnly,
  DreamCodesSchema,
  type DreamCodes,
  type DreamQuestion,
  type ResearchReading,
} from '@dreamer/shared';
import { z } from 'zod';
import { KB_LLM } from '../ai/ai.module';
import { LlmService } from '../ai/llm/llm.service';
import { fenceDreamText } from '../ai/prompts/interpretation-context';
import { PromptService } from '../ai/prompts/prompt.service';
import { medicalWording } from '../ai/prompts/safety';
import { numberCitations } from './citations';
import type { IndexedFinding } from './kb-search';

/** Prompt versions of the dialogue - written into the interpretation's promptVersion. */
export const KB_PROMPTS = {
  facts: 'v1',
  next: 'v3',
  reading: 'v3',
  hvdc: 'v1',
} as const;

/*
  Closed lists are plain strings in these schemas and filtered afterwards: as enums
  in arrays they make Gemini refuse the schema ("too many states for serving").
*/
const FactsSchema = z.object({
  summary: z.string(),
  symbols: z.array(z.string()),
  other_images: z.array(z.string()),
  topics: z.array(z.string()),
  emotions: z.array(z.string()),
  conditions: z.array(z.object({ name: z.string(), value: z.enum(['yes', 'no']) })),
  crisis: z.boolean(),
});
const NextSchema = z.object({
  action: z.enum(['ask', 'read']),
  important: z.array(z.string()),
  questions: z.array(
    z.object({ text: z.string(), options: z.array(z.string()), condition: z.string() }),
  ),
});
const ReadingSchema = z.object({
  title: z.string(),
  opening: z.string(),
  sections: z.array(z.object({ heading: z.string(), text: z.string() })),
  day: z.string(),
  question: z.string(),
  unknown: z.string(),
});

/** What the dream says, for the search and the decision. */
export interface DreamFacts {
  /** Two or three English sentences describing the dream - the search query. */
  summary: string;
  symbols: string[];
  topics: string[];
  emotions: string[];
  /** Conditions the dream or the person stated: true = applies. */
  known: Record<string, boolean>;
  crisis: boolean;
}

export interface PendingQuestion extends DreamQuestion {
  condition: string;
}

const slugs = LIBRARY_CONTENT.map((s) => s.slug);

/** Cards as the prompts read them: id, claim, who was studied, strength, for whom. */
export const cardsBlock = (cards: readonly IndexedFinding[]): string =>
  cards
    .map(
      (c) =>
        `id: ${c.id} | ${c.claim} | studied: ${c.population} | ${c.method}, strength ${c.strength} | domain: ${c.domain} | applies to: ${c.conditions.join(', ') || 'anyone'}`,
    )
    .join('\n');

/**
 * The three model steps of the dialogue reading (BE-17): facts from the dream,
 * "ask or read", and the reading. The search between them is KbIndexService;
 * where the dialogue stands is the interpretation's business. The facts take the
 * interpretation's model; the decision and the reading take KB_LLM_MODEL.
 */
@Injectable()
export class KbDialogueService {
  private readonly logger = new Logger(KbDialogueService.name);

  constructor(
    private readonly llm: LlmService,
    @Inject(KB_LLM) private readonly kbLlm: LlmService,
    private readonly prompts: PromptService,
  ) {}

  async facts(
    text: string,
    known: string[],
    ctx: { userId: string; dreamId: string },
  ): Promise<{ facts: DreamFacts; costUsd: number }> {
    const { value, costUsd } = await this.llm.structured(
      this.prompts.render(
        'kb-dream-facts',
        {
          symbols: slugs.join(', '),
          topics: KB_TOPICS.join(', '),
          conditions: KB_CONDITIONS.join(', '),
          known: known.join('\n') || 'nothing yet',
          dream: fenceDreamText(text),
        },
        KB_PROMPTS.facts,
      ),
      FactsSchema,
      'kb_dream_facts',
      { kind: 'interpret', ...ctx },
    );
    const conditions = value.conditions.filter((c) =>
      (KB_CONDITIONS as readonly string[]).includes(c.name),
    );
    return {
      facts: {
        summary: value.summary,
        symbols: kbOnly(slugs, value.symbols),
        topics: kbOnly(KB_TOPICS, value.topics),
        emotions: value.emotions.slice(0, 8),
        known: Object.fromEntries(conditions.map((c) => [c.name, c.value === 'yes'])),
        crisis: value.crisis,
      },
      costUsd,
    };
  }

  /** The dream's simplified HVDC counts for the profile (BE-17.7). */
  async codes(text: string, ctx: { userId: string; dreamId: string }): Promise<DreamCodes> {
    const { value } = await this.llm.structured(
      this.prompts.render('kb-hvdc', { dream: fenceDreamText(text) }, KB_PROMPTS.hvdc),
      DreamCodesSchema,
      'kb_hvdc',
      { kind: 'interpret', ...ctx },
    );
    return value;
  }

  /** "ask" with 1-3 questions, or "read". The last round always reads. */
  async next(
    facts: DreamFacts,
    known: string[],
    cards: readonly IndexedFinding[],
    round: number,
    maxRounds: number,
    ctx: { userId: string; dreamId: string },
  ): Promise<{ questions: PendingQuestion[]; costUsd: number }> {
    if (round > maxRounds || !cards.length) return { questions: [], costUsd: 0 };
    const { value, costUsd } = await this.kbLlm.structured(
      this.prompts.render(
        'kb-dialogue-next',
        {
          round: String(round),
          maxRounds: String(maxRounds),
          summary: facts.summary,
          known: known.join('\n') || 'nothing yet',
          cards: cardsBlock(cards),
        },
        KB_PROMPTS.next,
      ),
      NextSchema,
      'kb_dialogue_next',
      { kind: 'interpret', ...ctx },
    );
    if (value.action === 'read') return { questions: [], costUsd };
    const questions = value.questions
      .filter((q) => q.text.trim() && q.options.length >= 2)
      .slice(0, 3)
      .map((q, i) => ({
        id: `r${round}q${i + 1}`,
        text: q.text.trim(),
        options: q.options.slice(0, 4).map((o) => o.trim()),
        condition: q.condition,
      }));
    return { questions, costUsd };
  }

  /**
   * The research reading. Citations are card ids in the model's text; the code
   * numbers them and drops any id that was not among the cards found.
   */
  async reading(
    text: string,
    known: string[],
    cards: readonly IndexedFinding[],
    ctx: { userId: string; dreamId: string },
  ): Promise<{ reading: ResearchReading; plain: string; cited: string[]; costUsd: number }> {
    const { value, costUsd } = await this.kbLlm.structured(
      this.prompts.render(
        'kb-reading',
        {
          known: known.join('\n') || 'nothing',
          dream: fenceDreamText(text),
          cards: cardsBlock(cards),
        },
        KB_PROMPTS.reading,
      ),
      ReadingSchema,
      'kb_reading',
      { kind: 'interpret', ...ctx },
    );
    const byId = new Map(cards.map((c) => [c.id, c]));
    const numbered = numberCitations(
      value.sections.map((s) => s.text),
      new Set(byId.keys()),
    );
    if (numbered.unknown.length)
      this.logger.warn(
        `Reading cited ${numbered.unknown.length} ids that were not found - dropped`,
      );
    const sections = value.sections
      .map((s, i) => ({ heading: s.heading.trim(), text: numbered.texts[i]!.trim() }))
      .filter((s) => s.text);
    const reading: ResearchReading = {
      opening: value.opening.trim(),
      sections,
      day: value.day.trim(),
      question: value.question.trim(),
      unknown: value.unknown.trim() || null,
      sources: numbered.cited.map((id, i) => {
        const card = byId.get(id)!;
        return {
          n: i + 1,
          title: card.source.title,
          year: card.source.year,
          journal: card.source.journal,
          url: card.source.doi ? `https://doi.org/${card.source.doi}` : card.source.url,
          finding: card.claim,
        };
      }),
    };
    const plain = [
      reading.opening,
      ...sections.map((s) => s.text.replace(/\s*\[\d+(?:, \d+)*\]/g, '')),
    ]
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    const flagged = medicalWording(plain);
    if (flagged.length) this.logger.warn(`Reading has ${flagged.length} medical phrases`);
    return { reading, plain, cited: numbered.cited, costUsd };
  }
}
