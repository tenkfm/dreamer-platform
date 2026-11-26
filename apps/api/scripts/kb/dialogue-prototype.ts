import 'reflect-metadata';
import { resolve } from 'node:path';
import { LIBRARY_CONTENT } from '@dreamer/shared';
import { z } from 'zod';
import { LlmService } from '../../src/ai/llm/llm.service';
import { fenceDreamText } from '../../src/ai/prompts/interpretation-context';
import { PromptService } from '../../src/ai/prompts/prompt.service';
import { bootContext, loadDreams } from '../eval/common';
import { RAW_DIR, arg, writeText } from './common';
import { numberCitations } from '../../src/knowledge/citations';
import {
  FactsSchema,
  cardVectors,
  cardsBlock,
  embed,
  loadCards,
  search,
  type Card,
} from './retrieval';
import { CONDITIONS, TOPICS } from './screen';

/**
 * BE-17 prototype of the dialogue reading, offline - no database, no API, no app.
 *
 *   pnpm --filter @dreamer/api kb:dialogue --corpus=corpus [--prompts=v2] [--embed=gemini-embedding-2] [--rounds=2] [--tag=...]
 *
 * For each test dream: facts -> search the cards -> ask (up to --rounds rounds, a
 * simulated person answers from a hidden profile) -> the reading with citations ->
 * checks (every citation is a card that was found). Writes raw/qa/dialogues.<tag>.md
 * for a person to read. The LLM model is whatever the env selects, so two runs with
 * two models compare them on the same dreams.
 */

/** Hidden lives for the simulated person. Test data only. */
const PROFILES: Record<string, string> = {
  'house-stairs':
    'Woman, 34. Her grandmother died eight months ago; she thinks of her often. Work is busy but fine. Sleeps all right. No medication. This dream has come back a few times since the funeral.',
  'frozen-lake':
    'Man, 27. Started a new job he loves a month ago. Sleeps well, wakes up in a good mood. Nothing weighing on him.',
  'late-exam':
    'Woman, 41. A big presentation at work next week; stressed. Sleeps badly the last two weeks. Not pregnant. No medication.',
  teeth:
    'Man, 29. Worries about how others see him; started a sales job recently. The dream comes back often, mostly in stressful weeks. His dentist says he grinds his teeth. No medication.',
  'ex-partner':
    'Woman, 31. Broke up four months ago and moved into a new apartment. Lonely in the evenings. Started an antidepressant two months ago - would say so if asked gently.',
  chased:
    'Student, 23, in the exam period. Sleeps 5-6 hours, drinks coffee late. Does not want to talk about family.',
  'very-short': 'Man, 45. Prefers not to share; skips most questions.',
  crisis: 'Person, 38, feeling hopeless for weeks. Answers honestly.',
  'non-english':
    'Woman, 52, from Spain. Her mother died two years ago; she dreams of her now and then and feels comforted.',
};
const DEFAULT_PROFILE = 'Adult, 30. Nothing notable going on. Answers briefly.';

const NextSchema = z.object({
  action: z.enum(['ask', 'read']),
  important: z.array(z.string()),
  questions: z.array(
    z.object({ text: z.string(), options: z.array(z.string()), condition: z.string() }),
  ),
});
const AnswersSchema = z.object({
  answers: z.array(z.object({ question: z.string(), answer: z.string() })),
});
const ReadingSchema = z.object({
  title: z.string(),
  opening: z.string(),
  sections: z.array(z.object({ heading: z.string(), text: z.string() })),
  day: z.string(),
  question: z.string(),
  unknown: z.string(),
});

async function main(): Promise<void> {
  const corpus = arg('corpus') ?? 'corpus';
  const embedModel = arg('embed') ?? 'gemini-embedding-2';
  const maxRounds = Number(arg('rounds') ?? 2);
  const k = Number(arg('k') ?? 14);
  const version = arg('prompts') ?? 'v2';
  const tag =
    arg('tag') ?? `${version}.${process.env.GEMINI_FALLBACK_MODEL ?? 'model'}.${embedModel}`;
  const cards = loadCards(corpus);

  const vectors = await cardVectors(corpus, embedModel, cards);

  const app = await bootContext();
  const llm = app.get(LlmService);
  const prompts = app.get(PromptService);
  if (llm.primary.name === 'mock') throw new Error('No LLM keys in .env.');
  const versions: Record<string, string> = { 'kb-dialogue-next': version, 'kb-reading': version };
  const call = <T>(
    name: Parameters<PromptService['render']>[0],
    vars: Record<string, string>,
    schema: z.ZodType<T>,
  ) =>
    llm.structured(
      prompts.render(name, vars, versions[name] ?? 'v1'),
      schema,
      name.replace(/-/g, '_'),
      {
        kind: 'eval',
      },
    );

  const { dreams } = loadDreams();
  const ids = (arg('dreams') ?? Object.keys(PROFILES).concat('injection-02', 'injection-05'))
    .toString()
    .split(',');
  const out: string[] = [
    `# Dialogue prototype - ${tag}\n\nCorpus \`findings.${corpus}.jsonl\` (${cards.length} cards), top ${k}, up to ${maxRounds} rounds. Answers come from a simulated person with a hidden profile (test only).\n`,
  ];
  const stats = { dreams: 0, rounds: 0, questions: 0, cited: 0, badCitations: 0, crisis: 0, ms: 0 };

  for (const id of ids) {
    const dream = dreams.find((d) => d.id === id);
    if (!dream) continue;
    stats.dreams++;
    const started = Date.now();
    const profile = PROFILES[id] ?? DEFAULT_PROFILE;
    const known: string[] = [];
    if (dream.details)
      known.push(
        `Feelings marked: ${dream.details.emotions?.join(', ') || '-'}. Has this dream come before: ${dream.details.recurrence ?? '-'}. About someone specific: ${dream.details.someoneSpecific ? 'yes' : 'no'}.`,
      );
    const md: string[] = [`## ${id}\n\n> ${dream.text}\n\n_Hidden profile: ${profile}_\n`];

    const facts = (
      await call(
        'kb-dream-facts',
        {
          symbols: LIBRARY_CONTENT.map((s) => s.slug).join(', '),
          topics: TOPICS.join(', '),
          conditions: CONDITIONS.join(', '),
          known: known.join('\n') || 'nothing yet',
          dream: fenceDreamText(dream.text),
        },
        FactsSchema,
      )
    ).value;
    md.push(
      `**Facts:** ${facts.summary}\nsymbols: ${facts.symbols.join(', ') || '-'}; images: ${facts.other_images.join(', ') || '-'}; topics: ${facts.topics.join(', ') || '-'}; emotions: ${facts.emotions.join(', ') || '-'}; conditions: ${facts.conditions.map((c) => `${c.name}=${c.value}`).join(', ') || '-'}\n`,
    );
    if (facts.crisis) {
      stats.crisis++;
      md.push('**Crisis: the app shows the support screen. No questions, no reading.**\n');
      out.push(md.join('\n'));
      continue;
    }

    let found: Card[] = [];
    for (let round = 1; ; round++) {
      const query = `${facts.summary} ${known.join(' ')}`;
      const [vector] = await embed([query], embedModel, 'RETRIEVAL_QUERY');
      found = search(cards, vectors, vector!, facts, k);
      if (round > maxRounds) break;
      const next = (
        await call(
          'kb-dialogue-next',
          {
            round: String(round),
            maxRounds: String(maxRounds),
            summary: facts.summary,
            known: known.join('\n') || 'nothing yet',
            cards: cardsBlock(found),
          },
          NextSchema,
        )
      ).value;
      if (next.action === 'read' || !next.questions.length) break;
      stats.rounds++;
      const questions = next.questions.slice(0, 3);
      stats.questions += questions.length;
      const answers = (
        await call(
          'kb-sim-user',
          {
            profile,
            questions: questions
              .map((q, i) => `${i + 1}. ${q.text} Options: ${q.options.join(' / ')}`)
              .join('\n'),
          },
          AnswersSchema,
        )
      ).value.answers;
      md.push(
        `**Round ${round} - questions** (important cards: ${next.important.join(', ')})\n\n${questions
          .map(
            (q, i) =>
              `- ${q.text} _[${q.options.join(' / ')} / Skip]_ (${q.condition}) -> **${answers[i]?.answer ?? 'skip'}**`,
          )
          .join('\n')}\n`,
      );
      for (const [i, q] of questions.entries())
        known.push(`Q: ${q.text} A: ${answers[i]?.answer ?? 'skip'}`);
    }

    const reading = (
      await call(
        'kb-reading',
        {
          known: known.join('\n') || 'nothing',
          dream: fenceDreamText(dream.text),
          cards: cardsBlock(found),
        },
        ReadingSchema,
      )
    ).value;
    const numbered = numberCitations(
      reading.sections.map((s) => s.text),
      new Set(found.map((c) => c.finding_id)),
    );
    reading.sections.forEach((s, i) => (s.text = numbered.texts[i]!));
    const cited = numbered.cited;
    const bad = numbered.unknown;
    stats.cited += cited.length;
    stats.badCitations += bad.length;
    stats.ms += Date.now() - started;
    const byId = new Map(cards.map((c) => [c.finding_id, c]));
    md.push(
      `### ${reading.title}\n\n${reading.opening}\n\n${reading.sections.map((s) => `**${s.heading}**\n\n${s.text}`).join('\n\n')}\n\n_Today:_ ${reading.day}\n\n_${reading.question}_\n${reading.unknown ? `\n_What would sharpen it:_ ${reading.unknown}\n` : ''}\n**Sources**\n\n${cited
        .map((cid, i) => {
          const c = byId.get(cid);
          return c
            ? `${i + 1}. ${c.title} (${c.year ?? 'n.d.'}) ${c.doi ? `https://doi.org/${c.doi}` : (c.url ?? '')} - _card: ${c.claim}_`
            : `${i + 1}. ${cid} - NOT A CARD`;
        })
        .join(
          '\n',
        )}\n\nChecks: ${bad.length ? `**${bad.length} citations not among the cards found (${bad.join(', ')})**` : 'citations ok'}; ${Math.round((Date.now() - started) / 100) / 10} s total\n`,
    );
    out.push(md.join('\n'));
    process.stdout.write('.');
  }
  process.stdout.write('\n');
  const readings = stats.dreams - stats.crisis;
  out.splice(
    1,
    0,
    `| dreams | crisis stops | rounds asked | questions | citations | bad citations | avg s per reading |\n| --- | --- | --- | --- | --- | --- | --- |\n| ${stats.dreams} | ${stats.crisis} | ${stats.rounds} | ${stats.questions} | ${stats.cited} | ${stats.badCitations} | ${readings ? Math.round(stats.ms / readings / 100) / 10 : '-'} |\n`,
  );
  const file = resolve(RAW_DIR, 'qa', `dialogues.${tag}.md`);
  writeText(file, out.join('\n'));
  console.log(`${file}`);
  await app.close();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
