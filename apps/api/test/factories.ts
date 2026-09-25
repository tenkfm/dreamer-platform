import type { Emotion, Lens, SubscriptionStatus } from '@prisma/client';
import { testPrisma } from './database';

/*
  Test data in one place: a row with sensible defaults, overridable where a
  test cares. Tests that need a signed-in user use signedInUser (auth-helpers).
*/

const prisma = testPrisma();
let n = 0;
const next = () => `${Date.now().toString(36)}-${(n++).toString(36)}`;

export function aUser(
  data: { email?: string; timezone?: string; lens?: Lens; variant?: 'hard' | 'oneFree' } = {},
) {
  return prisma.user.create({
    data: {
      email: data.email ?? `user-${next()}@example.com`,
      abVariant: data.variant ?? 'hard',
      profile: {
        create: { timezone: data.timezone ?? 'UTC', preferredLens: data.lens ?? 'psychology' },
      },
    },
  });
}

export function aSubscription(userId: string, status: SubscriptionStatus = 'active', days = 365) {
  return prisma.subscription.create({
    data: {
      userId,
      status,
      plan: 'yearly',
      store: 'appStore',
      willRenew: status !== 'cancelled',
      expiresAt: new Date(Date.now() + days * 86_400_000),
    },
  });
}

/** A dream still being interpreted (text stored as plain: the API reads legacy rows as they are). */
export function aDream(
  userId: string,
  data: { text?: string; emotions?: Emotion[]; createdAt?: Date } = {},
) {
  return prisma.dream.create({
    data: {
      userId,
      clientId: `client-${next()}`,
      text: data.text ?? 'I was walking by a quiet lake at dawn.',
      emotions: data.emotions ?? [],
      createdAt: data.createdAt,
    },
  });
}

/** A finished dream, as the worker leaves it: interpretation, three symbols, searchable. */
export async function anInterpretedDream(
  userId: string,
  data: {
    text?: string;
    title?: string;
    symbols?: string[];
    safetyFlag?: boolean;
    emotions?: Emotion[];
    createdAt?: Date;
  } = {},
) {
  const text = data.text ?? 'I was walking by a quiet lake at dawn.';
  const dream = await prisma.dream.create({
    data: {
      userId,
      clientId: `client-${next()}`,
      text,
      title: data.title ?? 'A quiet lake',
      emotions: data.emotions ?? ['calm'],
      status: 'ready',
      analysisStep: 4,
      createdAt: data.createdAt,
      interpretation: {
        create: {
          schemaVersion: 1,
          promptVersion: 'interpret/v1',
          provider: 'mock',
          model: 'mock',
          safetyFlag: data.safetyFlag ?? false,
          content: {
            lenses: {
              psychology: 'A calm reading.',
              spiritual: 'A quiet sign.',
              dreamBook: 'Water: calm days.',
            },
            forYou: 'What would make tomorrow a little calmer?',
            imagePrompt: 'A quiet lake at dawn',
          },
        },
      },
      symbols: {
        create: (data.symbols ?? ['lake', 'dawn', 'path']).map((keyword, position) => ({
          position,
          name: keyword,
          meaning: 'Something to notice',
          icon: 'sparkle',
          keyword,
        })),
      },
    },
  });
  await prisma.$executeRaw`UPDATE "dreams" SET "search" = dream_search_vector("id", ${text}) WHERE "id" = ${dream.id}::uuid`;
  return dream;
}
