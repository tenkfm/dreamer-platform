import { beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase, testPrisma } from './database';
import { aDream, anInterpretedDream, aSubscription, aUser } from './factories';

const prisma = testPrisma();

describe('test factories', () => {
  beforeEach(() => resetDatabase(prisma));

  it('build a consistent world: user with profile, subscription, dreams in both states', async () => {
    const user = await aUser({ timezone: 'Europe/Warsaw', variant: 'oneFree' });
    await aSubscription(user.id, 'trialing', 7);
    await aDream(user.id);
    const ready = await anInterpretedDream(user.id, { symbols: ['stairs', 'house', 'voice'] });
    const [search] = await prisma.$queryRaw<Array<{ found: boolean }>>`
      SELECT "search" @@ to_tsquery('english', 'lake') AS found FROM "dreams" WHERE "id" = ${ready.id}::uuid`;
    expect(search?.found).toBe(true);
    expect(await prisma.profile.findUniqueOrThrow({ where: { userId: user.id } })).toMatchObject({
      timezone: 'Europe/Warsaw',
    });
    expect(await prisma.dream.count({ where: { userId: user.id } })).toBe(2);
    expect(await prisma.dreamSymbol.count({ where: { dreamId: ready.id } })).toBe(3);
  });
});
