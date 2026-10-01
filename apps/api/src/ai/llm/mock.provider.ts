import type { InterpretationContent } from '@dreamer/shared';
import type { LlmPrompt, LlmProvider, LlmResult } from './llm.types';

/** Symbols the mock recognises in a dream text: keyword -> [name, meaning, icon]. */
const KNOWN: Record<string, [string, string, InterpretationContent['symbols'][number]['icon']]> = {
  stair: ['Stairs', 'Progress step by step', 'stairs'],
  house: ['A house', 'Your inner world', 'house'],
  home: ['Home', 'Belonging and safety', 'house'],
  water: ['Water', 'Emotions rising', 'water'],
  lake: ['A lake', 'Feelings held still', 'water'],
  sea: ['The sea', 'Depth of feeling', 'water'],
  fly: ['Flying', 'Freedom and perspective', 'bird'],
  dog: ['A dog', 'Loyalty and comfort', 'heart'],
  mother: ['Your mother', 'Care and support', 'person'],
  grandmother: ['Grandmother', 'Roots and safety', 'house'],
  chase: ['Being chased', 'Something you avoid', 'person'],
  teeth: ['Teeth', 'Control and self-image', 'person'],
  door: ['A door', 'A new possibility', 'sparkle'],
  voice: ['A voice', 'A part of you asking for attention', 'person'],
  night: ['Night', 'The unknown', 'moon'],
  forest: ['A forest', 'Growth and mystery', 'leaf'],
};

const FILLER = [
  ['Moonlight', 'Quiet intuition', 'moon'],
  ['A path', 'A choice ahead', 'sparkle'],
  ['A window', 'A new view', 'eye'],
] as const;

function sentenceCase(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Development stand-in when no LLM key is configured: a deterministic,
 * schema-valid interpretation built from the words of the dream. It exists so
 * the whole flow runs locally - it is labelled provider "mock" everywhere and
 * never used when a real provider is configured.
 */
export class MockLlmProvider implements LlmProvider {
  readonly name = 'mock';
  readonly model = 'mock-interpreter';

  constructor(private readonly delayMs = 400) {}

  private dreamText(prompt: LlmPrompt): string {
    const match = /<dream>([\s\S]*?)<\/dream>/.exec(prompt.user);
    return (match?.[1] ?? prompt.user).trim();
  }

  build(text: string): InterpretationContent {
    const lower = text.toLowerCase();
    const found = Object.entries(KNOWN)
      .filter(([key]) => lower.includes(key))
      .map(([key, [name, meaning, icon]]) => ({
        name,
        meaning,
        icon,
        keyword: key === 'stair' ? 'stairs' : key,
      }));
    const symbols = [
      ...found,
      ...FILLER.map(([name, meaning, icon]) => ({
        name,
        meaning,
        icon,
        keyword: name.toLowerCase().replace(/^a /, ''),
      })),
    ].slice(0, 3);
    const names = symbols.map((s) => s.name.toLowerCase()).join(', ');
    const firstWords = text.split(/[.!?]/)[0]?.split(/\s+/).slice(0, 6).join(' ') ?? 'A dream';
    const crisis =
      /\b(kill myself|suicide|end my life|don'?t want to (wake|live)|self[- ]harm|hurt myself)\b/i.test(
        text,
      );

    const lens = (opening: string) =>
      `${opening} In this dream, ${names} carry the weight of what you are living through right now. Dreams like this rarely predict events; they show how your mind is arranging recent feelings, memories and unfinished questions. Notice which moment felt strongest, because that is usually where the meaning sits. Let the image stay with you for a moment today and see what it quietly points to.`;
    return {
      title: sentenceCase(firstWords).slice(0, 80),
      lenses: {
        psychology: lens(
          'From a psychological view, this dream reflects something you are processing slowly.',
        ),
        spiritual: lens(
          'Spiritually, this dream reads as an invitation to look inward with patience.',
        ),
        dreamBook: lens(
          'In the classic dream book, these images point to a coming change in a familiar matter.',
        ),
      },
      symbols,
      forYou: crisis
        ? 'It sounds like you are carrying something heavy right now. You deserve support from someone you trust. Who could you reach out to today, even with a short message?'
        : 'Something in this dream is asking for a little of your attention this week. What is one small step you could take toward it, starting today?',
      imagePrompt: `A dreamlike pastel scene: ${names}, soft morning sky, airy light`,
      safetyFlag: crisis,
    };
  }

  /** The web interpreter's shape: one longer lens, plain symbols (prompts/web-interpret). */
  private buildWeb(text: string) {
    const app = this.build(text);
    return {
      title: app.title,
      psychology: `${app.lenses.psychology} ${app.lenses.psychology.split('. ').slice(0, 3).join('. ')}.`,
      symbols: app.symbols.map(({ name, meaning }) => ({ name, meaning })),
      safetyFlag: app.safetyFlag,
    };
  }

  async structured(
    prompt: LlmPrompt,
    _schema?: unknown,
    toolName?: string,
  ): Promise<LlmResult<unknown>> {
    await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    const text = this.dreamText(prompt);
    return {
      value: toolName === 'web_interpretation' ? this.buildWeb(text) : this.build(text),
      usage: { inputTokens: 0, outputTokens: 0, credits: null },
      latencyMs: this.delayMs,
    };
  }

  async stream(prompt: LlmPrompt, onDelta: (delta: string) => void): Promise<LlmResult<string>> {
    const text = this.build(this.dreamText(prompt)).lenses.psychology;
    for (const word of text.split(' ')) {
      await new Promise((resolve) => setTimeout(resolve, this.delayMs / 40));
      onDelta(`${word} `);
    }
    return {
      value: text,
      usage: { inputTokens: 0, outputTokens: 0, credits: null },
      latencyMs: this.delayMs,
    };
  }
}
