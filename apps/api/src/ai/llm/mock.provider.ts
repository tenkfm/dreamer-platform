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

  /**
   * The knowledge base dialogue (BE-17), deterministic: the facts name the library
   * symbols the text contains; the first round asks whether the dream recurs, a
   * round that already has an answer reads; the reading cites the first two cards.
   */
  private buildKb(prompt: LlmPrompt, toolName: string): unknown {
    const text = this.dreamText(prompt);
    if (toolName === 'kb_dream_facts') {
      const lower = text.toLowerCase();
      return {
        summary: `The dreamer describes: ${text.slice(0, 200)}`,
        symbols: ['teeth-falling-out', 'being-chased', 'water', 'stairs'].filter((s) =>
          lower.includes(s.split('-')[0]!.replace(/s$/, '')),
        ),
        other_images: [],
        topics: ['typical_dreams'],
        emotions: [],
        conditions: [],
        crisis: this.build(text).safetyFlag,
      };
    }
    if (toolName === 'kb_hvdc') {
      const lower = text.toLowerCase();
      const has = (re: RegExp) => (re.test(lower) ? 1 : 0);
      return {
        maleCharacters: has(/\b(man|father|brother|grandfather|he)\b/),
        femaleCharacters: has(/\b(woman|mother|sister|grandmother|she)\b/),
        familiarCharacters: has(/\b(my|our) \w+/),
        unfamiliarCharacters: has(/\b(someone|stranger|a man|a woman)\b/),
        friends: has(/\bfriend/),
        animals: has(/\b(dog|cat|snake|bird|horse|animal)/),
        aggressions: has(/\b(chased|attack|hit|fight)/),
        friendliness: has(/\b(hug|help|kind|smil)/),
        sexuality: 0,
        misfortunes: has(/\b(fell|falling|lost|teeth)/),
        successes: 0,
        failures: has(/\blate\b/),
        indoorSettings: has(/\b(house|room|hallway|school|dinner)/),
        outdoorSettings: has(/\b(sea|lake|forest|street|market|beach)/),
        familiarSettings: has(/\b(my|our) (house|home|school)|grandmother/),
        unfamiliarSettings: 0,
        positiveEmotions: has(/\b(happy|calm|joy)/),
        negativeEmotions: has(/\b(afraid|scared|anxious|fear|hide)/),
      };
    }
    const ids = [...prompt.user.matchAll(/^id: (\S+)/gm)].map((m) => m[1]!);
    if (toolName === 'kb_dialogue_next') {
      const answered = /\bQ: /.test(prompt.user);
      return answered || !ids.length
        ? { action: 'read', important: ids.slice(0, 3), questions: [] }
        : {
            action: 'ask',
            important: ids.slice(0, 3),
            questions: [
              {
                text: 'Has this dream come back before?',
                options: ['Yes, often', 'Once or twice', 'No, it is new'],
                condition: 'recurring_dream',
              },
            ],
          };
    }
    const cite = (n: number) => (ids[n] ? ` [${ids[n]}]` : '');
    return {
      title: 'A dream worth a look',
      opening: 'This dream touches on something many people know from their own nights.',
      sections: [
        {
          heading: 'What research found',
          text: `Dreams like this are common in large surveys of adults, and most people have one at some point${cite(0)}. They often follow the feelings of the days before, especially a week of pressure or change${cite(1)}. Noticing that link can make the dream feel less strange and more like a message from your own week.`,
        },
      ],
      day: 'You might notice the feeling of the dream in a quiet moment today.',
      question: 'Which part of the dream stays with you most?',
      unknown: '',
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
      value: toolName?.startsWith('kb_')
        ? this.buildKb(prompt, toolName)
        : toolName === 'web_interpretation'
          ? this.buildWeb(text)
          : this.build(text),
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
