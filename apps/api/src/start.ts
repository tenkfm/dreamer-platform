import { spawnSync } from 'node:child_process';

/**
 * The image's entry point: one image, the role from the environment - for
 * hosts where a service cannot override the command (Railway). Compose keeps
 * naming the command itself.
 *
 *   SERVICE_ROLE=worker       -> the worker (dist/worker.js)
 *   SERVICE_ROLE=api (or unset) -> the API; with MIGRATE_ON_START=true it applies
 *                                the migrations first and does not start if they fail;
 *                                with SEED_LIBRARY_ON_START=true it adds missing library symbols,
 *                                with =overwrite it also rewrites the existing ones (one deploy,
 *                                after the texts changed - then back to true)
 *
 * Only one service may migrate on start (the API): two at once would race.
 */
function migrate(): void {
  const result = spawnSync(
    process.execPath,
    ['node_modules/prisma/build/index.js', 'migrate', 'deploy'],
    { stdio: 'inherit' },
  );
  if (result.status !== 0) {
    console.error('Migrations failed - not starting the API');
    process.exit(result.status ?? 1);
  }
}

/**
 * Creates the library symbols that are missing; `overwrite` also rewrites the
 * existing ones (and with them any edit made in the admin). A failure is
 * logged, not fatal: the API is useful without it.
 */
function seedLibrary(overwrite: boolean): void {
  const args = [`${__dirname}/cli/seed-library.js`, ...(overwrite ? ['--overwrite'] : [])];
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (result.status !== 0) console.error('Library seed failed - starting the API anyway');
}

if (process.env.SERVICE_ROLE === 'worker') {
  void import('./worker');
} else {
  if (process.env.MIGRATE_ON_START === 'true') migrate();
  const seed = process.env.SEED_LIBRARY_ON_START;
  if (seed === 'true' || seed === 'overwrite') seedLibrary(seed === 'overwrite');
  void import('./main');
}
