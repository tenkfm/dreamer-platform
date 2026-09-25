import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { alias } from './vite.config';

/**
 * Targeted rather than blanket: what is worth covering is where the app decides
 * something - the data layer, pure helpers, route rules and the interactive
 * components whose behaviour (keyboard, focus, state) a DOM can observe.
 */
export default defineConfig({
  plugins: [react()],
  resolve: { alias },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.spec.{ts,tsx}'],
    css: false,
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'text'],
      include: ['src/data/**/*.ts', 'src/shared/lib/**/*.ts', 'src/app/router/**/*.ts'],
      exclude: ['src/**/*.spec.{ts,tsx}'],
    },
  },
});
