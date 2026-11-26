import type { DreamQuestions } from '@dreamer/shared';
import { z } from 'zod';
import type { DreamTextCipher } from '../dreams/dream-text';

/**
 * Where a dialogue reading stands (BE-17), stored sealed in dream_dialogues.state:
 * the facts drawn from the dream, the answers so far (as "Q: ... A: ..." lines the
 * prompts read) and the questions waiting. All of it comes from what the person
 * told us, so it is encrypted like the dream text and never logged.
 */
export const DialogueStateSchema = z.object({
  facts: z.object({
    summary: z.string(),
    symbols: z.array(z.string()),
    topics: z.array(z.string()),
    emotions: z.array(z.string()),
    known: z.record(z.string(), z.boolean()),
    crisis: z.boolean(),
  }),
  known: z.array(z.string()),
  pending: z
    .object({
      round: z.number().int(),
      questions: z.array(
        z.object({
          id: z.string(),
          text: z.string(),
          options: z.array(z.string()),
          condition: z.string(),
        }),
      ),
    })
    .nullable(),
});
export type DialogueState = z.infer<typeof DialogueStateSchema>;

export const sealState = (cipher: DreamTextCipher, state: DialogueState): string =>
  cipher.seal(JSON.stringify(state));

export const openState = (cipher: DreamTextCipher, sealed: string): DialogueState =>
  DialogueStateSchema.parse(JSON.parse(cipher.open(sealed)));

/** The questions as the app sees them - without the condition each is about. */
export function pendingQuestions(state: DialogueState): DreamQuestions | null {
  if (!state.pending) return null;
  return {
    round: state.pending.round,
    questions: state.pending.questions.map(({ id, text, options }) => ({ id, text, options })),
  };
}
