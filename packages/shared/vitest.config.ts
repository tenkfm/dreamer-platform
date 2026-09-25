import { defineConfig } from 'vitest/config';

/**
 * The shared package is where a rule lives when both the web app and the API
 * need it, so a gap here is a rule only one side enforces. Everything in it is
 * a pure function or a constant, which keeps a high bar cheap.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'text'],
      include: ['src/**/*.ts'],
      exclude: ['src/index.ts', 'src/**/*.spec.ts'],
      thresholds: { lines: 95, functions: 95, branches: 90, statements: 95 },
    },
  },
});
