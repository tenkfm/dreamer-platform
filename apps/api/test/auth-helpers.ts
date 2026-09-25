import type { INestApplication } from '@nestjs/common';
import { TokenService } from '../src/auth/token.service';
import { testPrisma } from './database';

/** A user with a profile and a valid access token - the starting point of most API tests. */
export async function signedInUser(
  app: INestApplication,
  data: { email?: string; name?: string } = {},
) {
  const prisma = testPrisma();
  const user = await prisma.user.create({
    data: {
      email: data.email ?? `user-${Math.random().toString(36).slice(2)}@example.com`,
      profile: { create: { name: data.name ?? null } },
    },
  });
  const tokens = await app.get(TokenService).issue(user.id, false);
  return { user, tokens, auth: { Authorization: `Bearer ${tokens.accessToken}` } };
}
