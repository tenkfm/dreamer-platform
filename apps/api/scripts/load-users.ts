import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import { TokenService } from '../src/auth/token.service';
import { DreamTextCipher } from '../src/dreams/dream-text';
import { PrismaService } from '../src/prisma/prisma.service';
import { arg, bootContext, writeReport } from './eval/common';

/**
 * Users for the k6 load test (BE-11.3): N premium accounts, each with a few
 * interpreted dreams to read, and their access tokens (15 minutes - create
 * them right before the run). Never against production.
 *
 *   pnpm --filter @dreamer/api load:users --count=200
 *   pnpm --filter @dreamer/api load:users --cleanup
 */
const DOMAIN = 'load.dreamer.test';

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Load users are never made in production.');
  const app = await bootContext();
  const prisma = app.get(PrismaService);
  const removed = await prisma.user.deleteMany({ where: { email: { endsWith: `@${DOMAIN}` } } });
  if (process.argv.includes('--cleanup')) {
    console.log(`Removed ${removed.count} load users`);
    await app.close();
    return;
  }
  const count = Number(arg('count') ?? 200);
  const tokens = app.get(TokenService);
  const cipher = app.get(DreamTextCipher);
  const users: Array<{ id: string; accessToken: string; dreamIds: string[] }> = [];
  for (let i = 0; i < count; i++) {
    const user = await prisma.user.create({
      data: {
        email: `load-${i}@${DOMAIN}`,
        abVariant: 'hard',
        profile: { create: {} },
        subscription: {
          create: {
            status: 'active',
            plan: 'yearly',
            willRenew: true,
            expiresAt: new Date(Date.now() + 30 * 86_400_000),
          },
        },
      },
    });
    const dreamIds: string[] = [];
    for (let d = 0; d < 3; d++) {
      const dream = await prisma.dream.create({
        data: {
          userId: user.id,
          clientId: `load-${i}-${d}`,
          text: cipher.seal(`A load test dream number ${d} about stairs, water and a quiet house.`),
          title: `Load dream ${d}`,
          status: 'ready',
          analysisStep: 4,
          emotions: ['calm'],
          interpretation: {
            create: {
              schemaVersion: 1,
              promptVersion: 'interpret/v1',
              provider: 'mock',
              model: 'mock',
              content: {
                lenses: { psychology: 'p', spiritual: 's', dreamBook: 'b' },
                forYou: 'f?',
                imagePrompt: 'i',
              },
            },
          },
          symbols: {
            create: [
              { position: 0, name: 'Stairs', meaning: 'Steps', icon: 'stairs', keyword: 'stairs' },
            ],
          },
        },
      });
      dreamIds.push(dream.id);
    }
    const pair = await tokens.issue(user.id, false);
    users.push({ id: user.id, accessToken: pair.accessToken, dreamIds });
  }
  const out = arg('out');
  const content = JSON.stringify(users);
  if (out) writeFileSync(out, content);
  console.log(
    `${count} load users (removed ${removed.count} old): ${out ?? writeReport('load-users.json', content)}`,
  );
  await app.close();
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
