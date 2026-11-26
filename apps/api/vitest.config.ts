import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

/**
 * SWC instead of esbuild for the transform: esbuild drops
 * `emitDecoratorMetadata`, and without it Nest's injector cannot resolve a
 * single constructor - so every test that assembles a real module (the
 * integration and e2e suites) would fail to boot for reasons that are not ours.
 */
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.spec.ts', 'test/**/*.spec.ts', 'scripts/**/*.spec.ts'],
    globalSetup: ['./test/global-setup.ts'],
    setupFiles: ['./test/setup.ts'],
    // Suites that touch the database share one and truncate between tests.
    fileParallelism: false,
    testTimeout: 20_000,
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'text'],
      include: ['src/**/*.ts'],
      exclude: ['src/main.ts', 'src/worker.ts', 'src/**/*.module.ts', 'src/**/*.spec.ts'],
      // The build fails below these. The four modules a user's money and
      // dreams go through are held to 80% each (BE-11.1).
      thresholds: {
        lines: 85,
        'src/auth/**': { lines: 80 },
        'src/dreams/**': { lines: 80 },
        'src/subscriptions/**': { lines: 80 },
        'src/interpretation/**': { lines: 80 },
      },
    },
  },
});
