import { beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase, testPrisma } from './database';

const prisma = testPrisma();

async function userWithEverything() {
  const user = await prisma.user.create({
    data: {
      email: 'anna@example.com',
      profile: { create: { name: 'Anna', preferredLens: 'spiritual' } },
      identities: { create: { provider: 'apple', subject: 'apple-sub-1' } },
      subscription: { create: { status: 'trialing', plan: 'yearly' } },
      devices: { create: { token: 'ab'.repeat(32) } },
    },
  });
  const dream = await prisma.dream.create({
    data: {
      userId: user.id,
      clientId: 'client-1',
      text: 'I was back in my grandmother’s house',
      emotions: ['anxiety', 'confusion'],
      symbols: {
        create: [
          {
            position: 0,
            name: 'Staircase down',
            meaning: 'Progress',
            icon: 'stairs',
            keyword: 'stairs',
          },
        ],
      },
      images: { create: { provider: 'kie', model: 'm', prompt: 'p' } },
      audio: { create: { lens: 'psychology', provider: 'kie', textHash: 'h' } },
    },
  });
  await prisma.aiUsage.create({
    data: {
      userId: user.id,
      dreamId: dream.id,
      kind: 'interpret',
      provider: 'kie',
      model: 'm',
      latencyMs: 10,
      success: true,
    },
  });
  return { user, dream };
}

describe('schema', () => {
  beforeEach(() => resetDatabase(prisma));

  it('stores the contract enum values as they are', async () => {
    const { dream } = await userWithEverything();
    const saved = await prisma.dream.findUniqueOrThrow({ where: { id: dream.id } });
    expect(saved.emotions).toEqual(['anxiety', 'confusion']);
    expect(saved.status).toBe('analyzing');
    expect(saved.analysisStep).toBe(0);
  });

  it('refuses a second dream with the same clientId for the same user', async () => {
    const { user } = await userWithEverything();
    await expect(
      prisma.dream.create({ data: { userId: user.id, clientId: 'client-1', text: 'again' } }),
    ).rejects.toThrow(/Unique constraint/);
  });

  it('deletes everything a user owns with the user, keeping cost history anonymous', async () => {
    const { user } = await userWithEverything();
    await prisma.user.delete({ where: { id: user.id } });
    const counts = await Promise.all([
      prisma.profile.count(),
      prisma.authIdentity.count(),
      prisma.subscription.count(),
      prisma.deviceToken.count(),
      prisma.dream.count(),
      prisma.dreamSymbol.count(),
      prisma.dreamImage.count(),
      prisma.dreamAudio.count(),
    ]);
    expect(counts).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    const usage = await prisma.aiUsage.findMany();
    expect(usage).toHaveLength(1);
    expect(usage[0]).toMatchObject({ userId: null, dreamId: null });
  });
});
