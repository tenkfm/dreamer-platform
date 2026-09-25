import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';

/**
 * A real Postgres for the tests whose point is a property of the database -
 * cascades, unique constraints, idempotency. Mocking Prisma there would test
 * the mock.
 *
 * A database of its own (`dreamer_test`) next to the dev one, reached directly
 * rather than through PgBouncer: migrations and TRUNCATE need a session.
 */
const TEST_DATABASE = 'dreamer_test';

function directUrl(): string {
  const direct =
    process.env.DIRECT_URL ||
    process.env.DATABASE_URL?.replace(':57433/', ':57432/').replace('?pgbouncer=true', '');
  if (!direct)
    throw new Error(
      'DIRECT_URL is not set - run `pnpm infra:up` and create .env from .env.example.',
    );
  return direct;
}

export function testDatabaseUrl(): string {
  const url = new URL(directUrl());
  url.pathname = `/${TEST_DATABASE}`;
  url.search = '';
  return url.toString();
}

/** Creates the test database if needed and brings it to the current migrations (once per run). */
export async function prepareTestDatabase(): Promise<void> {
  const admin = new URL(directUrl());
  admin.pathname = '/postgres';
  admin.search = '';
  const client = new PrismaClient({ datasources: { db: { url: admin.toString() } } });
  try {
    const rows = await client.$queryRawUnsafe<unknown[]>(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      TEST_DATABASE,
    );
    // An identifier, not a value - it cannot be parameterised; it is the constant above.
    if (rows.length === 0) await client.$executeRawUnsafe(`CREATE DATABASE "${TEST_DATABASE}"`);
  } catch (error) {
    throw new Error(
      `Cannot reach Postgres for the test database (${(error as Error).message}). Run \`pnpm infra:up\`.`,
    );
  } finally {
    await client.$disconnect();
  }
  const url = testDatabaseUrl();
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
    stdio: 'pipe',
  });
}

let shared: PrismaClient | undefined;

/** One client for the whole run, on the test database. */
export function testPrisma(): PrismaClient {
  shared ??= new PrismaClient({ datasources: { db: { url: testDatabaseUrl() } } });
  return shared;
}

/** Empties every table - call in beforeEach of suites that write. */
export async function resetDatabase(prisma: PrismaClient = testPrisma()): Promise<void> {
  const tables = await prisma.$queryRawUnsafe<{ tablename: string }[]>(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'",
  );
  if (tables.length === 0) return;
  await prisma.$executeRawUnsafe(
    `TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`,
  );
}
