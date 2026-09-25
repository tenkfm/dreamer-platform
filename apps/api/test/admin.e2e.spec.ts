import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedLibrary } from '../prisma/seed-library';
import { createTestApp } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();

describe('admin', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp({ real: true, admin: true });
  }, 60_000);
  afterAll(() => app.close());
  beforeEach(() => Promise.all([resetDatabase(prisma), resetRedis()]));

  async function signIn(password = 'test-admin-password') {
    const agent = request.agent(app.getHttpServer());
    const res = await agent
      .post('/admin/login')
      .type('form')
      .send({ email: 'admin@dreamer.test', password });
    return { agent, res };
  }

  async function dream(userId: string, text: string, safetyFlag: boolean) {
    return prisma.dream.create({
      data: {
        userId,
        clientId: `admin-${Math.random().toString(36).slice(2)}`,
        text,
        title: 'A private title',
        notes: 'Private notes',
        status: 'ready',
        interpretation: {
          create: {
            schemaVersion: 1,
            promptVersion: 'interpret/v1',
            provider: 'mock',
            model: 'm',
            content: {},
            safetyFlag,
          },
        },
      },
    });
  }

  it('serves its login page and its scripts', async () => {
    const login = await request(app.getHttpServer()).get('/admin/login').expect(200);
    expect(login.text).toContain('app.bundle.js');
    for (const bundle of ['app.bundle.js', 'global.bundle.js', 'design-system.bundle.js']) {
      const res = await request(app.getHttpServer())
        .get(`/admin/frontend/assets/${bundle}`)
        .expect(200);
      expect(res.headers['content-type']).toContain('javascript');
    }
  });

  it('is closed without a login, and a wrong password does not open it', async () => {
    const anonymous = await request(app.getHttpServer()).get(
      '/admin/api/resources/User/actions/list',
    );
    expect(anonymous.status).toBe(302);
    expect(anonymous.headers.location).toContain('/admin/login');
    const { agent } = await signIn('wrong');
    expect((await agent.get('/admin/api/resources/User/actions/list')).status).toBe(302);
  });

  it('lists users and dreams, but never a dream’s text, notes or title', async () => {
    const { user } = await signedInUser(app, { email: 'anna@example.com' });
    await dream(user.id, 'I dreamed something very private.', false);
    const { agent } = await signIn();

    const users = await agent.get('/admin/api/resources/User/actions/list').expect(200);
    expect(JSON.stringify(users.body)).toContain('anna@example.com');

    // Not on screen and not in the JSON behind it - on the dream, or on anything that pulls it in.
    const { id } = await prisma.dream.findFirstOrThrow();
    await prisma.aiUsage.create({
      data: {
        userId: user.id,
        dreamId: id,
        kind: 'interpret',
        provider: 'kie',
        model: 'm',
        latencyMs: 1,
        success: true,
      },
    });
    const answers = [
      await agent.get('/admin/api/resources/Dream/actions/list').expect(200),
      await agent.get(`/admin/api/resources/Dream/records/${id}/show`).expect(200),
      await agent.get('/admin/api/resources/Interpretation/actions/list').expect(200),
      await agent.get('/admin/api/resources/AiUsage/actions/list').expect(200),
    ];
    // Dreams cannot be searched at all (AdminJS answers a refused action with 200 and an error).
    const search = await agent.get('/admin/api/resources/Dream/search/private');
    expect(search.body).toMatchObject({
      records: [],
      record: { baseError: { type: 'ForbiddenError' } },
    });
    answers.push(search);
    expect(answers[0]!.body.records).toHaveLength(1);
    for (const answer of answers) {
      const raw = JSON.stringify(answer.body);
      expect(raw).not.toContain('very private');
      expect(raw).not.toContain('Private notes');
      expect(raw).not.toContain('A private title');
    }
  });

  it('opens the text of a safety-flagged dream only, and writes every opening to the audit log', async () => {
    const { user } = await signedInUser(app);
    const calm = await dream(user.id, 'A calm dream about a lake.', false);
    const flagged = await dream(user.id, 'I do not want to wake up <script>x</script>', true);
    const { agent } = await signIn();

    await agent.get(`/admin/dream-text/${calm.id}`).expect(403);
    const res = await agent.get(`/admin/dream-text/${flagged.id}`).expect(200);
    expect(res.text).toContain('I do not want to wake up &lt;script&gt;');
    expect(await prisma.adminAuditLog.findMany()).toMatchObject([
      { admin: 'admin@dreamer.test', action: 'dream_text_viewed', target: flagged.id },
    ]);
    await request(app.getHttpServer()).get(`/admin/dream-text/${flagged.id}`).expect(302);
  });

  it('edits the library, which refreshes the app’s cached answers', async () => {
    await seedLibrary(prisma as unknown as PrismaClient);
    const { auth } = await signedInUser(app);
    const before = await request(app.getHttpServer())
      .get('/v1/library/symbols/teeth-falling-out')
      .set(auth)
      .expect(200);
    expect(before.body.meaning).toBe('Control and self-image');

    const { agent } = await signIn();
    await agent
      .post('/admin/api/resources/LibrarySymbol/records/teeth-falling-out/edit')
      .type('form')
      .send({ meaning: 'Losing your grip' })
      .expect(200);
    const after = await request(app.getHttpServer())
      .get('/v1/library/symbols/teeth-falling-out')
      .set(auth)
      .expect(200);
    expect(after.body.meaning).toBe('Losing your grip');
  });

  it('shows the Gate 1 report', async () => {
    const { agent } = await signIn();
    const res = await agent.get('/admin/reports/gate1?from=2026-10-01&to=2026-10-15').expect(200);
    expect(res.text).toContain('Trials started');
    expect(res.text).toContain('CAC per new payer');
    await agent.get('/admin/reports/gate1?from=nope').expect(400);
  });

  it('shows the health of queues and providers', async () => {
    const { agent } = await signIn();
    const res = await agent.get('/admin/reports/health').expect(200);
    expect(res.text).toContain('All within thresholds.');
    expect(res.text).toContain('interpret');
  });

  it('shows the AI cost per user', async () => {
    const { user } = await signedInUser(app);
    await prisma.aiUsage.create({
      data: {
        userId: user.id,
        kind: 'interpret',
        provider: 'kie',
        model: 'm',
        costUsd: 0.0123,
        latencyMs: 900,
        success: true,
      },
    });
    const { agent } = await signIn();
    const res = await agent.get('/admin/reports/ai-cost').expect(200);
    expect(res.text).toContain(user.id);
    expect(res.text).toContain('$0.0123');
  });
});
