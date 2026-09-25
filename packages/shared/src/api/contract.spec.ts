import { describe, expect, it } from 'vitest';
import {
  API_ERROR_CODES,
  API_ERROR_STATUS,
  AppleSignInSchema,
  CreateDreamSchema,
  DreamEventSchema,
  EmailSignInRequestSchema,
  InterpretationContentSchema,
  RegisterDeviceSchema,
  UpdateDreamSchema,
  UpdateProfileSchema,
  alternativeLenses,
  interpretationQuality,
  isPremiumStatus,
  planForProduct,
  wordCount,
} from './index';

/** The interpretation of the design's Interpretation screen. */
const design = {
  title: 'The house with endless stairs',
  lenses: {
    psychology:
      'Endless stairs in a familiar house often appear when you are working through something slowly, one step at a time, without seeing where it ends. Your grandmother’s house points to roots and safety. The voice calling from below is a part of you asking for attention - a feeling or a decision you keep postponing.',
    spiritual:
      'Going down stairs is a classic image of a journey inward, toward memory and intuition. A house that keeps growing suggests your inner world is larger than you let yourself explore. The calling voice is often read as guidance: something from your past holds wisdom for your present.',
    dreamBook:
      'Stairs going down: a time of reflection before a change. An old family house: news from family, or a return to an old question. Hearing your name called: an important message is near, so listen to the people close to you this week.',
  },
  symbols: [
    {
      name: 'Staircase down',
      meaning: 'Progress you can’t see yet',
      icon: 'stairs',
      keyword: 'Stairs',
    },
    { name: 'Grandmother’s house', meaning: 'Roots and safety', icon: 'house', keyword: 'house' },
    {
      name: 'A voice calling',
      meaning: 'A part of you asking for attention',
      icon: 'megaphone',
      keyword: 'voice',
    },
  ],
  forYou:
    'You mentioned stress at work. Dreams like this often come when a decision feels unfinished. What is the one step you keep putting off?',
  imagePrompt: 'An endless staircase descending inside a warm old house, soft morning light',
  safetyFlag: false,
};

describe('InterpretationContentSchema', () => {
  it('accepts the design interpretation, normalizing keywords and unknown icons', () => {
    const parsed = InterpretationContentSchema.parse(design);
    expect(parsed.symbols.map((s) => s.keyword)).toEqual(['stairs', 'house', 'voice']);
    expect(parsed.symbols[2]?.icon).toBe('sparkle');
  });

  it('rejects a missing lens, the wrong number of symbols and a runaway text', () => {
    const { dreamBook: _drop, ...twoLenses } = design.lenses;
    expect(InterpretationContentSchema.safeParse({ ...design, lenses: twoLenses }).success).toBe(
      false,
    );
    expect(
      InterpretationContentSchema.safeParse({ ...design, symbols: design.symbols.slice(0, 2) })
        .success,
    ).toBe(false);
    const essay = Array.from({ length: 200 }, () => 'word').join(' ');
    expect(
      InterpretationContentSchema.safeParse({
        ...design,
        lenses: { ...design.lenses, psychology: essay },
      }).success,
    ).toBe(false);
  });

  it('reports the exact product targets separately from validity', () => {
    const report = interpretationQuality(InterpretationContentSchema.parse(design));
    // The design copy itself runs a little short of the targets (55 / 48 / 46
    // words per lens, 24 for "For you") - valid, but the eval would flag it.
    expect(report.ok).toBe(false);
    expect(report.issues).toContain('psychology: 55 words');
    expect(report.issues).toContain(`forYou: ${wordCount(design.forYou)} words`);
    expect(report.issues).not.toContain('forYou: does not end with a question');
  });
});

describe('request schemas', () => {
  it('validates a dream create', () => {
    const ok = CreateDreamSchema.parse({
      clientId: 'c7f2a3b4-0000',
      text: '  I was flying  ',
      details: { emotions: ['joy', 'calm'], recurrence: 'never', someoneSpecific: false },
    });
    expect(ok.text).toBe('I was flying');
    expect(
      CreateDreamSchema.safeParse({
        clientId: 'c7f2a3b4-0000',
        text: 'I was flying',
        details: { emotions: ['joy', 'joy'], recurrence: 'never', someoneSpecific: false },
      }).success,
    ).toBe(false);
    expect(CreateDreamSchema.safeParse({ clientId: 'x', text: 'I was flying' }).success).toBe(
      false,
    );
  });

  it('refuses empty patches', () => {
    expect(UpdateProfileSchema.safeParse({}).success).toBe(false);
    expect(UpdateDreamSchema.safeParse({}).success).toBe(false);
    expect(
      UpdateProfileSchema.parse({ preferredLens: 'dreamBook', timezone: 'Europe/Warsaw' }),
    ).toBeTruthy();
    expect(UpdateProfileSchema.safeParse({ reminder: { time: '7:30' } }).success).toBe(false);
  });

  it('normalizes emails and checks tokens', () => {
    expect(EmailSignInRequestSchema.parse({ email: ' Anna@Example.COM ' }).email).toBe(
      'anna@example.com',
    );
    expect(AppleSignInSchema.safeParse({ identityToken: 'short' }).success).toBe(false);
    expect(RegisterDeviceSchema.safeParse({ token: 'zz', environment: 'sandbox' }).success).toBe(
      false,
    );
  });

  it('parses dream events by type', () => {
    expect(DreamEventSchema.parse({ type: 'step', analysisStep: 2 })).toEqual({
      type: 'step',
      analysisStep: 2,
    });
    expect(DreamEventSchema.safeParse({ type: 'step', analysisStep: 7 }).success).toBe(false);
  });
});

describe('rules', () => {
  it('gives every error code a status', () => {
    for (const code of API_ERROR_CODES) expect(API_ERROR_STATUS[code]).toBeGreaterThanOrEqual(400);
    expect(API_ERROR_STATUS.PREMIUM_REQUIRED).toBe(402);
    expect(API_ERROR_STATUS.RATE_LIMITED).toBe(429);
  });

  it('decides premium from the status and the expiry', () => {
    const now = new Date('2026-10-01T00:00:00Z');
    expect(isPremiumStatus('trialing', null, now)).toBe(true);
    expect(isPremiumStatus('billingIssue', null, now)).toBe(false);
    expect(isPremiumStatus('cancelled', new Date('2026-10-05T00:00:00Z'), now)).toBe(true);
    expect(isPremiumStatus('cancelled', new Date('2026-09-05T00:00:00Z'), now)).toBe(false);
    expect(isPremiumStatus('expired', null, now)).toBe(false);
  });

  it('maps store products to plans', () => {
    expect(planForProduct('dreamer.yearly')).toBe('yearly');
    expect(planForProduct('dreamer.weekly:p1w')).toBe('weekly');
    expect(planForProduct('something.else')).toBeNull();
  });

  it('lists the alternative lenses in catalogue order', () => {
    expect(alternativeLenses('spiritual')).toEqual(['psychology', 'dreamBook']);
  });
});
