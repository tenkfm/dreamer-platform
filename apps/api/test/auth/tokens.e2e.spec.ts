import { Controller, Get, type INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TokenService } from '../../src/auth/token.service';
import { CurrentUser, type AuthUser } from '../../src/common/decorators/current-user.decorator';
import { createTestApp } from '../app';
import { resetDatabase, testPrisma } from '../database';
import { resetRedis } from '../redis';
import { mountedRoutes } from '../routes';

@Controller('probe-auth')
class WhoAmIController {
  @Get()
  whoami(@CurrentUser() user: AuthUser) {
    return user;
  }
}

describe('tokens and the auth guard', () => {
  let app: INestApplication;
  let tokens: TokenService;
  let userId: string;
  const prisma = testPrisma();

  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    app = await createTestApp({ real: true, controllers: [WhoAmIController] });
    tokens = app.get(TokenService);
    userId = (await prisma.user.create({ data: { email: 'anna@example.com' } })).id;
  });
  afterEach(() => app.close());

  const http = () => request(app.getHttpServer());
  const refresh = (refreshToken: string) => http().post('/v1/auth/refresh').send({ refreshToken });
  const whoami = (access?: string) => {
    const req = http().get('/v1/probe-auth');
    return access ? req.set('Authorization', `Bearer ${access}`) : req;
  };

  it('lets a valid access token through and names the user', async () => {
    const pair = await tokens.issue(userId, false);
    await whoami(pair.accessToken).expect(200, { id: userId });
  });

  it('answers 401 AUTH_REQUIRED without a token and AUTH_INVALID_TOKEN with a bad one', async () => {
    expect((await whoami().expect(401)).body.error.code).toBe('AUTH_REQUIRED');
    expect((await whoami('not-a-jwt').expect(401)).body.error.code).toBe('AUTH_INVALID_TOKEN');
  });

  it('refuses an expired access token and a refresh token used as access', async () => {
    const expired = await app
      .get(JwtService)
      .signAsync({ sub: userId, typ: 'access' }, { expiresIn: -10 });
    await whoami(expired).expect(401);
    const pair = await tokens.issue(userId, false);
    await whoami(pair.refreshToken).expect(401);
  });

  it('refuses the access token of a deleted account', async () => {
    const pair = await tokens.issue(userId, false);
    await prisma.user.delete({ where: { id: userId } });
    expect((await whoami(pair.accessToken).expect(401)).body.error.code).toBe('AUTH_INVALID_TOKEN');
  });

  it('rotates the refresh token on every use', async () => {
    const first = await tokens.issue(userId, true);
    const second = await refresh(first.refreshToken).expect(200);
    expect(second.body.refreshToken).not.toBe(first.refreshToken);
    expect(second.body.user).toEqual({ id: userId, isNew: false });
    await whoami(second.body.accessToken).expect(200);
    const third = await refresh(second.body.refreshToken).expect(200);
    expect(third.body.refreshToken).not.toBe(second.body.refreshToken);
  });

  /** Moves the rotation of every revoked token back past the retry grace (60 s). */
  const ageRotations = () =>
    prisma.refreshToken.updateMany({
      where: { revokedAt: { not: null } },
      data: { revokedAt: new Date(Date.now() - 61_000) },
    });

  it('treats reuse of a rotated refresh token as theft and revokes the whole family', async () => {
    const first = await tokens.issue(userId, true);
    const second = await refresh(first.refreshToken).expect(200);
    await ageRotations();
    const reused = await refresh(first.refreshToken).expect(401);
    expect(reused.body.error.message).toMatch(/reused/);
    // The legitimate descendant is dead too: the device must sign in again.
    await refresh(second.body.refreshToken).expect(401);
  });

  it('takes a rotated token sent again at once as a retry, not theft', async () => {
    // The answer of the first refresh was lost: the app still holds the old token.
    const first = await tokens.issue(userId, true);
    const lost = await refresh(first.refreshToken).expect(200);
    const retried = await refresh(first.refreshToken).expect(200);
    expect(retried.body.refreshToken).not.toBe(lost.body.refreshToken);
    await whoami(retried.body.accessToken).expect(200);
    // Both successors live on; neither is treated as stolen.
    await refresh(retried.body.refreshToken).expect(200);
    await refresh(lost.body.refreshToken).expect(200);
  });

  it('lets both of two concurrent refreshes through', async () => {
    const first = await tokens.issue(userId, true);
    const results = await Promise.all([refresh(first.refreshToken), refresh(first.refreshToken)]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    for (const r of results) await refresh(r.body.refreshToken).expect(200);
  });

  it('gives no grace to a token whose session was signed out', async () => {
    const first = await tokens.issue(userId, true);
    const second = await refresh(first.refreshToken).expect(200);
    await http()
      .post('/v1/auth/logout')
      .set('Authorization', `Bearer ${second.body.accessToken}`)
      .send({ refreshToken: second.body.refreshToken })
      .expect(204);
    await refresh(first.refreshToken).expect(401);
  });

  it('keeps an active session going: each refresh moves the expiry ahead', async () => {
    const first = await tokens.issue(userId, true);
    await new Promise((r) => setTimeout(r, 20));
    const second = await refresh(first.refreshToken).expect(200);
    expect(Date.parse(second.body.refreshExpiresAt)).toBeGreaterThan(
      Date.parse(first.refreshExpiresAt),
    );
  });

  it('refuses an expired or unknown refresh token', async () => {
    const pair = await tokens.issue(userId, false);
    await prisma.refreshToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await refresh(pair.refreshToken).expect(401);
    await refresh('x'.repeat(43)).expect(401);
  });

  it('logs this device out, then every device', async () => {
    const phone = await tokens.issue(userId, false);
    const tablet = await tokens.issue(userId, false);
    await http()
      .post('/v1/auth/logout')
      .set('Authorization', `Bearer ${phone.accessToken}`)
      .send({ refreshToken: phone.refreshToken })
      .expect(204);
    await refresh(phone.refreshToken).expect(401);
    const tabletNext = await refresh(tablet.refreshToken).expect(200);

    await http()
      .post('/v1/auth/logout')
      .set('Authorization', `Bearer ${tabletNext.body.accessToken}`)
      .send({})
      .expect(204);
    await refresh(tabletNext.body.refreshToken).expect(401);
  });

  it('does not let one user log out another user’s token', async () => {
    const other = await prisma.user.create({ data: { email: 'bob@example.com' } });
    const mine = await tokens.issue(userId, false);
    const theirs = await tokens.issue(other.id, false);
    await http()
      .post('/v1/auth/logout')
      .set('Authorization', `Bearer ${mine.accessToken}`)
      .send({ refreshToken: theirs.refreshToken })
      .expect(204);
    await refresh(theirs.refreshToken).expect(200);
  });

  it('closes every non-public route by default', async () => {
    const routes = mountedRoutes(app).filter((route) => !route.isPublic);
    expect(routes.length).toBeGreaterThan(0);
    for (const route of routes) {
      const path = route.path.replace(/\{\w+\}/g, '00000000-0000-4000-8000-000000000000');
      const res = await http()[route.method](path).send({});
      expect(res.status, `${route.method.toUpperCase()} ${route.path}`).toBe(401);
    }
  });
});
