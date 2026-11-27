import { spawn, spawnSync } from 'node:child_process';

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
 *                                after the texts changed - then back to true);
 *                                with SEED_KB_ON_START=true it loads the knowledge base and
 *                                embeds the findings that have no vector yet, in the background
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

/**
 * The knowledge base (BE-17): new findings and sources from apps/api/kb, then the
 * missing vectors in a child process that does not hold up the start (the first
 * run embeds the whole base, ~20 s; later runs only what changed). Failures are
 * logged, not fatal: without the base the reading falls back to the usual lens.
 */
function seedKnowledgeBase(): void {
  const result = spawnSync(process.execPath, [`${__dirname}/cli/seed-kb.js`], { stdio: 'inherit' });
  if (result.status !== 0) {
    console.error('Knowledge base seed failed - starting the API anyway');
    return;
  }
  spawn(process.execPath, [`${__dirname}/cli/embed-kb.js`], { stdio: 'inherit' }).on(
    'exit',
    (code) => {
      if (code !== 0)
        console.error('Knowledge base embedding failed - run dist/cli/embed-kb.js again');
    },
  );
}

if (process.env.SERVICE_ROLE === 'worker') {
  void import('./worker');
} else {
  if (process.env.MIGRATE_ON_START === 'true') migrate();
  const seed = process.env.SEED_LIBRARY_ON_START;
  if (seed === 'true' || seed === 'overwrite') seedLibrary(seed === 'overwrite');
  if (process.env.SEED_KB_ON_START === 'true') seedKnowledgeBase();
  void import('./main');
}
