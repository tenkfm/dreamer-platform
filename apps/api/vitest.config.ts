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
    include: ['src/**/*.spec.ts', 'test/**/*.spec.ts'],
    globalSetup: ['./test/global-setup.ts'],
    setupFiles: ['./test/setup.ts'],
    // Suites that touch the database share one and truncate between tests.
    fileParallelism: false,
    testTimeout: 20_000,
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'text'],
      include: ['src/**/*.ts'],
      exclude: ['src/main.ts', 'src/**/*.module.ts', 'src/**/*.spec.ts'],
    },
  },
});
