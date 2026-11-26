import { LIBRARY_CONTENT } from '@dreamer/shared';
import { z } from 'zod';
import type { LlmService } from '../../src/ai/llm/llm.service';
import type { PromptService } from '../../src/ai/prompts/prompt.service';
import { CONDITIONS, DOMAINS, TOPICS } from './screen';

/** BE-17: the finding card - its schema and the one call that writes cards for a paper. */
export const METHODS = [
  'survey',
  'lab',
  'diary',
  'experiment',
  'content_analysis',
  'meta_analysis',
  'review',
  'case_study',
  'other',
] as const;
export const slugs = LIBRARY_CONTENT.map((s) => s.slug);

/*
  Closed lists (topics, conditions, symbols) are plain strings in the schema and
  filtered after the answer: as enums in arrays they make Gemini refuse the schema
  ("too many states for serving"). Array caps are left out for the same reason.
*/
const FindingSchema = z.object({
  claim: z.string().min(10).max(400),
  population: z.string().max(200),
  method: z.enum(METHODS),
  topics: z.array(z.string()),
  symbols: z.array(z.string()),
  app_use: z.string().max(300),
});
const FindingSchemaV2 = FindingSchema.extend({
  domain: z.enum(DOMAINS),
  conditions: z.array(z.string()),
});
export const only = <T extends string>(list: readonly T[], values: string[] | undefined) =>
  (values ?? []).filter((v): v is T => (list as readonly string[]).includes(v));
export type Finding = z.infer<typeof FindingSchema> & Partial<z.infer<typeof FindingSchemaV2>>;
export const outputSchema = (version: string): z.ZodType<{ findings: Finding[] }> =>
  z.object({ findings: z.array(version === 'v1' ? FindingSchema : FindingSchemaV2) });

export interface Screened {
  openalex_id: string;
  doi: string | null;
  title: string;
  year: number | null;
  journal: string | null;
  abstract: string | null;
  tier: 'A' | 'B';
  license: string | null;
  study_type: string;
  strength: string;
  topics: string[];
  cited_by: number;
  url: string | null;
}

/** Cards for one paper, with the closed lists enforced and the paper's provenance attached. */
export async function extractFindings(
  llm: LlmService,
  prompts: PromptService,
  paper: Screened,
  version: string,
): Promise<Array<Record<string, unknown>>> {
  const { value } = await llm.structured(
    prompts.render(
      'kb-findings',
      {
        symbols: slugs.join(', '),
        topics: TOPICS.join(', '),
        conditions: CONDITIONS.join(', '),
        title: paper.title,
        year: String(paper.year ?? ''),
        journal: paper.journal ?? '',
        text: paper.abstract ?? '',
      },
      version,
    ),
    outputSchema(version),
    'kb_findings',
    { kind: 'library' },
  );
  return value.findings.map((f, i) => ({
    finding_id: `${paper.openalex_id}-${i + 1}`,
    ...f,
    // The closed lists hold; anything else the model wrote is dropped, not kept.
    symbols: only(slugs, f.symbols),
    topics: only(TOPICS, f.topics),
    ...(f.conditions ? { conditions: only(CONDITIONS, f.conditions) } : {}),
    doi: paper.doi,
    title: paper.title,
    year: paper.year,
    journal: paper.journal,
    tier: paper.tier,
    license: paper.license,
    study_type: paper.study_type,
    strength: paper.strength,
    url: paper.url,
    openalex_id: paper.openalex_id,
  }));
}
