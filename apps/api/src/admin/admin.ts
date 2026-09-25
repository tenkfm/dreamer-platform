import { resolve as resolvePath } from 'node:path';
import { Logger } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response, Router } from 'express';
import { Gate1ReportService } from '../acquisition/gate1-report.service';
import { AiCostService } from '../ai/ai-cost.service';
import { AppConfigService } from '../config/app-config.service';
import { DreamTextCipher } from '../dreams/dream-text';
import { safeEqual } from '../crypto/tokens';
import { LibraryService } from '../library/library.service';
import { PrismaService } from '../prisma/prisma.service';
import { HealthMonitorService } from '../monitoring/health-monitor.service';
import { evaluate } from '../monitoring/health-rules';
import { costReport, escapeHtml, gate1Report, healthReport, page } from './admin-pages';

export const ADMIN_PATH = '/admin';

/**
 * AdminJS and its adapters ship as ES modules only; this API is CommonJS, and
 * TypeScript turns a plain `import()` into `require()`. A native dynamic
 * import keeps them loadable. Inside Vitest's vm there is no loader for it,
 * but there the code is ES modules and a plain `import()` is real.
 */
const nativeImport = new Function('specifier', 'return import(specifier)') as (
  specifier: string,
) => Promise<unknown>;

async function esmImport<T>(specifier: string): Promise<T> {
  try {
    return (await nativeImport(specifier)) as T;
  } catch (error) {
    if (!String((error as Error).message).includes('dynamic import callback')) throw error;
    return (await import(specifier)) as T;
  }
}

/* The parts of AdminJS this file touches (its types do not resolve under CommonJS). */
interface ActionContext {
  record?: { id(): string; params: Record<string, unknown>; toJSON(admin?: unknown): unknown };
  currentAdmin?: unknown;
}
type Action = Record<string, unknown>;
interface AdminJsModule {
  Router: { assets: Array<{ path: string; src: string }> };
  default: {
    new (options: Record<string, unknown>): {
      initialize(): Promise<void>;
      options: { rootPath: string };
    };
    registerAdapter(adapter: { Database: unknown; Resource: unknown }): void;
  };
}
interface AdminPrismaModule {
  Database: unknown;
  Resource: unknown;
  getModelByName(name: string): unknown;
}
interface AdminExpressModule {
  default: {
    buildAuthenticatedRouter(
      admin: unknown,
      auth: {
        authenticate(email: string, password: string): Promise<{ email: string } | null>;
        cookieName: string;
        cookiePassword: string;
      },
      router: Router | null,
      session: Record<string, unknown>,
    ): Router;
  };
}

const READ_ONLY: Record<string, Action> = {
  new: { isAccessible: false },
  edit: { isAccessible: false },
  delete: { isAccessible: false },
  bulkDelete: { isAccessible: false },
};

/** Personal content no admin screen shows. */
const hidden = (...names: string[]) =>
  Object.fromEntries(names.map((name) => [name, { isVisible: false }]));

/** Fields that hold a dream's content, on a dream and on its interpretation. */
const CONTENT_FIELDS = ['text', 'notes', 'title', 'search', 'content'];

interface RecordJson {
  params?: Record<string, unknown>;
  populated?: Record<string, RecordJson | null>;
  title?: string;
}

/**
 * `isVisible: false` only hides a field on screen - AdminJS's JSON still
 * carries it. This removes dream content from every record an action
 * answers with, including dreams pulled in as references (a usage row's or
 * an interpretation's `dream`).
 */
function scrub(record: RecordJson | null | undefined, isDream: boolean): void {
  if (!record) return;
  if (isDream && record.params) {
    for (const field of CONTENT_FIELDS) delete record.params[field];
    record.title = String(record.params.id ?? '');
  }
  if (!isDream && record.params) delete record.params.content;
  for (const [key, ref] of Object.entries(record.populated ?? {})) scrub(ref, key === 'dream');
}

const scrubbed = (isDream: boolean): Record<string, Action> => {
  const after = (response: { record?: RecordJson; records?: RecordJson[] }) => {
    scrub(response.record, isDream);
    response.records?.forEach((record) => scrub(record, isDream));
    return response;
  };
  return { list: { after }, show: { after }, search: { after } };
};

/**
 * The admin (AdminJS, like Creogen) at /admin: a login with
 * ADMIN_BASIC_AUTH_USER / _PASSWORD and a session signed with
 * ADMIN_SESSION_SECRET. Mounted before Nest's body parsers and helmet -
 * AdminJS parses its own forms and needs its own scripts.
 *
 * Dreams are sensitive: their text, notes and title never appear in AdminJS.
 * The text of a safety-flagged dream can be opened on a separate page, and
 * every opening is written to admin_audit_log.
 */
export async function mountAdmin(app: NestExpressApplication): Promise<boolean> {
  const config = app.get(AppConfigService);
  const logger = new Logger('Admin');
  const user = config.get('ADMIN_BASIC_AUTH_USER');
  const password = config.get('ADMIN_BASIC_AUTH_PASSWORD');
  const secret = config.get('ADMIN_SESSION_SECRET');
  if (!user || !password || !secret) {
    logger.warn(
      'Admin disabled - set ADMIN_BASIC_AUTH_USER, ADMIN_BASIC_AUTH_PASSWORD, ADMIN_SESSION_SECRET',
    );
    return false;
  }

  const prisma = app.get(PrismaService);
  const library = app.get(LibraryService);
  const cost = app.get(AiCostService);
  const health = app.get(HealthMonitorService);
  const gate1 = app.get(Gate1ReportService);
  const cipher = app.get(DreamTextCipher);
  const [{ default: AdminJS, Router: AdminRouter }, adapter, { default: AdminJSExpress }] =
    await Promise.all([
      esmImport<AdminJsModule>('adminjs'),
      esmImport<AdminPrismaModule>('@adminjs/prisma'),
      esmImport<AdminExpressModule>('@adminjs/express'),
    ]);
  AdminJS.registerAdapter({ Database: adapter.Database, Resource: adapter.Resource });
  const resource = (model: string, options: Record<string, unknown> = {}) => ({
    resource: { model: adapter.getModelByName(model), client: prisma },
    options,
  });
  const readText: Action = {
    actionType: 'record',
    icon: 'Eye',
    label: 'Read text (safety only, audited)',
    component: false,
    handler: (_req: unknown, _res: unknown, ctx: ActionContext) => ({
      record: ctx.record?.toJSON(ctx.currentAdmin),
      redirectUrl: `${ADMIN_PATH}/dream-text/${String(ctx.record?.params.dreamId ?? ctx.record?.id())}`,
    }),
  };
  const refreshLibrary = async (response: unknown) => {
    await library.invalidate();
    return response;
  };

  const admin = new AdminJS({
    rootPath: ADMIN_PATH,
    branding: { companyName: 'Dreamer', withMadeWithLove: false },
    resources: [
      resource('User', {
        navigation: { name: 'People' },
        listProperties: [
          'id',
          'email',
          'abVariant',
          'freeInterpretationsUsed',
          'createdAt',
          'lastSeenAt',
        ],
        actions: READ_ONLY,
      }),
      resource('Subscription', {
        navigation: { name: 'People' },
        actions: { ...READ_ONLY, ...scrubbed(false) },
      }),
      resource('Dream', {
        navigation: { name: 'Dreams' },
        titleProperty: 'id',
        properties: hidden(...CONTENT_FIELDS),
        listProperties: [
          'id',
          'userId',
          'status',
          'emotions',
          'analysisStep',
          'errorCode',
          'createdAt',
        ],
        // No search: dreams are found by id or by user, never by what they say.
        actions: { ...READ_ONLY, ...scrubbed(true), search: { isAccessible: false }, readText },
      }),
      resource('Interpretation', {
        navigation: { name: 'Dreams' },
        properties: hidden('content'),
        listProperties: [
          'dreamId',
          'safetyFlag',
          'provider',
          'model',
          'promptVersion',
          'latencyMs',
          'createdAt',
        ],
        filterProperties: ['safetyFlag', 'provider', 'model', 'promptVersion', 'createdAt'],
        actions: { ...READ_ONLY, ...scrubbed(false), readText },
      }),
      resource('LibrarySymbol', {
        navigation: { name: 'Library' },
        listProperties: ['slug', 'title', 'meaning', 'categories', 'popularity', 'published'],
        actions: {
          new: { after: refreshLibrary },
          edit: { after: refreshLibrary },
          delete: { after: refreshLibrary },
          bulkDelete: { after: refreshLibrary },
        },
      }),
      resource('AiUsage', {
        navigation: { name: 'AI' },
        listProperties: [
          'createdAt',
          'kind',
          'provider',
          'model',
          'costUsd',
          'latencyMs',
          'success',
          'userId',
        ],
        filterProperties: ['kind', 'provider', 'model', 'success', 'userId', 'createdAt'],
        actions: {
          ...READ_ONLY,
          ...scrubbed(false),
          gate1: {
            actionType: 'resource',
            icon: 'TrendingUp',
            label: 'Gate 1 report',
            component: false,
            handler: () => ({ redirectUrl: `${ADMIN_PATH}/reports/gate1` }),
          },
          health: {
            actionType: 'resource',
            icon: 'Activity',
            label: 'Health',
            component: false,
            handler: () => ({ redirectUrl: `${ADMIN_PATH}/reports/health` }),
          },
          costReport: {
            actionType: 'resource',
            icon: 'DollarSign',
            label: 'Cost report',
            component: false,
            handler: () => ({ redirectUrl: `${ADMIN_PATH}/reports/ai-cost` }),
          },
        },
      }),
      resource('AdSpend', {
        navigation: { name: 'AI' },
        listProperties: ['date', 'network', 'campaign', 'creative', 'spendUsd', 'installs'],
        filterProperties: ['date', 'network', 'campaign'],
      }),
      resource('KieTask', {
        navigation: { name: 'AI' },
        actions: { ...READ_ONLY, ...scrubbed(false) },
      }),
      resource('RevenueCatEvent', { navigation: { name: 'Audit' }, actions: READ_ONLY }),
      resource('AccountDeletion', { navigation: { name: 'Audit' }, actions: READ_ONLY }),
      resource('AdminAuditLog', { navigation: { name: 'Audit' }, actions: READ_ONLY }),
    ],
  });
  await admin.initialize();

  const router = AdminJSExpress.buildAuthenticatedRouter(
    admin,
    {
      authenticate: async (email, pass) =>
        safeEqual(email, user) && safeEqual(pass, password) ? { email } : null,
      cookieName: 'dreamer_admin',
      cookiePassword: secret,
    },
    null,
    {
      resave: false,
      saveUninitialized: false,
      secret,
      name: 'dreamer_admin',
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.isProduction,
        maxAge: 8 * 3600_000,
      },
    },
  );

  const signedIn = (req: Request, res: Response, next: NextFunction) => {
    const session = (req as Request & { session?: { adminUser?: { email: string } } }).session;
    if (!session?.adminUser) return res.redirect(`${ADMIN_PATH}/login`);
    res.locals.admin = session.adminUser.email;
    next();
  };

  router.get('/dream-text/:id', signedIn, async (req: Request, res: Response) => {
    const dream = await prisma.dream
      .findUnique({ where: { id: String(req.params.id) }, include: { interpretation: true } })
      .catch(() => null);
    if (!dream) return res.status(404).send(page('Dream not found', ''));
    if (!dream.interpretation?.safetyFlag)
      return res
        .status(403)
        .send(
          page('Not shown', '<p>A dream’s text is only shown when it was flagged for safety.</p>'),
        );
    await prisma.adminAuditLog.create({
      data: { admin: String(res.locals.admin), action: 'dream_text_viewed', target: dream.id },
    });
    logger.warn(`Dream ${dream.id} text opened by ${String(res.locals.admin)}`);
    res.send(
      page(
        'Safety-flagged dream',
        `<p class="note">Dream ${escapeHtml(dream.id)} of user ${escapeHtml(dream.userId)}, ${escapeHtml(dream.createdAt.toISOString())}. This view was recorded in the audit log.</p>
         <div class="text">${escapeHtml(cipher.open(dream.text))}</div>`,
      ),
    );
  });

  router.get('/reports/gate1', signedIn, async (req: Request, res: Response) => {
    const parse = (value: unknown) => (typeof value === 'string' && value ? new Date(value) : null);
    const to = parse(req.query.to) ?? new Date();
    const from = parse(req.query.from) ?? new Date(to.getTime() - 30 * 86_400_000);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()))
      return res.status(400).send(page('Gate 1', '<p>Invalid dates.</p>'));
    res.send(gate1Report(await gate1.report({ from, to })));
  });

  router.get('/reports/health', signedIn, async (_req: Request, res: Response) => {
    const metrics = await health.metrics();
    const thresholds = health.thresholds();
    res.send(healthReport(metrics, thresholds, evaluate(metrics, thresholds)));
  });

  router.get('/reports/ai-cost', signedIn, async (req: Request, res: Response) => {
    const parse = (value: unknown) => (typeof value === 'string' && value ? new Date(value) : null);
    const to = parse(req.query.to) ?? new Date();
    const from = parse(req.query.from) ?? new Date(to.getTime() - 30 * 86_400_000);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()))
      return res.status(400).send(page('AI cost', '<p>Invalid dates.</p>'));
    const period = { from, to };
    const [summary, perDay, perUser] = await Promise.all([
      cost.summary(period),
      cost.perDay(period),
      cost.perUser(period, 50),
    ]);
    res.send(costReport(from, to, summary, perDay, perUser));
  });

  // AdminJS's scripts and fonts live under node_modules/.pnpm/..., and
  // Express's sendFile refuses any path with a dot-segment by default, so the
  // adapter's own asset routes answer 404. The same files, served here first.
  const server = app.getHttpAdapter().getInstance() as import('express').Express;
  for (const asset of AdminRouter.assets)
    server.get(`${ADMIN_PATH}${asset.path}`, (_req: Request, res: Response) =>
      res.sendFile(resolvePath(asset.src), { dotfiles: 'allow', maxAge: '1d' }),
    );
  app.use(admin.options.rootPath, router);
  logger.log(`Admin at ${ADMIN_PATH}`);
  return true;
}
