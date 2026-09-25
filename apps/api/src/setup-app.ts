import { RequestMethod } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { mountAdmin } from './admin/admin';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

/** Everything below `/v1`; health stays at the root, where probes expect it. */
export const API_PREFIX = 'v1';

/**
 * Wiring shared by main.ts and the e2e tests, so the app under test is the app
 * that ships: prefix, error shape, security headers, proxy trust.
 */
export async function setupApp(
  app: NestExpressApplication,
  { admin = true }: { admin?: boolean } = {},
): Promise<void> {
  // First: AdminJS parses its own forms (before Nest's body parsers, added at
  // init) and serves its own scripts (before helmet's CSP).
  if (admin) await mountAdmin(app);
  app.setGlobalPrefix(API_PREFIX, {
    exclude: [
      { path: 'health', method: RequestMethod.GET },
      // Universal links: Apple and browsers look for these at the root.
      { path: '.well-known/apple-app-site-association', method: RequestMethod.GET },
      { path: 'auth/verify', method: RequestMethod.GET },
    ],
  });
  app.useGlobalFilters(new AllExceptionsFilter());
  app.use(helmet());
  // One hop: the edge nginx. Without it every request looks like it came from
  // the proxy, and per-IP rate limits would throttle all users as one.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.enableShutdownHooks();
}
