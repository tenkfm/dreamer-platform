import { INTERPRETATION_SCHEMA_VERSION } from '@dreamer/shared';
import { PrismaClient } from '@prisma/client';
import { SEED_DREAMS, SEED_USER } from './seed-data';
import { seedLibrary } from './seed-library';

/**
 * Development and staging data: Anna with a trialing yearly subscription and
 * the five dreams of the design's Journal. Idempotent - run it as often as you
 * like; it converges on the same rows (dates move with today, so the journal
 * always reads "Yesterday", "Tuesday", ... like the design).
 *
 * Never run against production: it refuses when NODE_ENV=production.
 */
const prisma = new PrismaClient();

function daysAgo(days: number, [hour, minute]: [number, number]): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, hour, minute);
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') throw new Error('The seed never runs in production.');

  const library = await seedLibrary(prisma);
  console.log(`Library: ${library.created} symbols created`);

  const user = await prisma.user.upsert({
    where: { email: SEED_USER.email },
    update: {},
    create: {
      email: SEED_USER.email,
      emailVerifiedAt: new Date(),
      identities: {
        create: [
          { provider: 'apple', subject: SEED_USER.appleSubject, email: SEED_USER.email },
          { provider: 'email', subject: SEED_USER.email, email: SEED_USER.email },
        ],
      },
    },
  });

  await prisma.profile.upsert({
    where: { userId: user.id },
    update: { name: SEED_USER.name },
    create: {
      userId: user.id,
      name: SEED_USER.name,
      goal: 'understand',
      preferredLens: 'psychology',
      timezone: 'America/New_York',
    },
  });

  const trialEnds = new Date(Date.now() + 6 * 24 * 3600 * 1000);
  await prisma.subscription.upsert({
    where: { userId: user.id },
    update: { status: 'trialing', expiresAt: trialEnds },
    create: {
      userId: user.id,
      status: 'trialing',
      plan: 'yearly',
      productId: 'dreamer.yearly',
      store: 'appStore',
      periodType: 'trial',
      expiresAt: trialEnds,
      willRenew: true,
      lastEventAt: new Date(),
    },
  });

  for (const seed of SEED_DREAMS) {
    const createdAt = daysAgo(seed.daysAgo, seed.time);
    const base = {
      text: seed.text,
      title: seed.title,
      emotions: seed.emotions,
      recurrence: seed.recurrence,
      someoneSpecific: seed.someoneSpecific,
      status: 'ready' as const,
      analysisStep: 4,
      createdAt,
      recordedAt: createdAt,
    };
    const dream = await prisma.dream.upsert({
      where: { userId_clientId: { userId: user.id, clientId: seed.clientId } },
      update: base,
      create: { ...base, userId: user.id, clientId: seed.clientId },
    });

    const content = { lenses: seed.lenses, forYou: seed.forYou, imagePrompt: seed.imagePrompt };
    await prisma.interpretation.upsert({
      where: { dreamId: dream.id },
      update: { content },
      create: {
        dreamId: dream.id,
        schemaVersion: INTERPRETATION_SCHEMA_VERSION,
        promptVersion: 'seed',
        provider: 'seed',
        model: 'seed',
        content,
        safetyFlag: false,
      },
    });

    await prisma.dreamSymbol.deleteMany({ where: { dreamId: dream.id } });
    await prisma.dreamSymbol.createMany({
      data: seed.symbols.map((symbol, position) => ({ dreamId: dream.id, position, ...symbol })),
    });

    // Images point at the design placeholders until real generations exist.
    await prisma.dreamImage.upsert({
      where: { dreamId_version: { dreamId: dream.id, version: 1 } },
      update: {},
      create: {
        dreamId: dream.id,
        version: 1,
        status: 'ready',
        provider: 'seed',
        model: 'seed',
        prompt: seed.imagePrompt,
        r2Key: `seed/${seed.clientId}.webp`,
        width: 1024,
        height: 1536,
        completedAt: createdAt,
      },
    });
  }

  const dreams = await prisma.dream.count({ where: { userId: user.id } });
  console.log(`Seeded ${SEED_USER.email}: ${dreams} dreams, trialing yearly.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
