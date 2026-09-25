import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export const alias = {
  '@': fileURLToPath(new URL('./src', import.meta.url)),
  // Consume the shared package as ESM source: its published build targets
  // CommonJS for the API, which Rollup cannot tree-shake. Types come from the
  // same source through tsconfig `paths`, so no build step is needed first.
  // The phase-1 web view models (see packages/shared/src/web); listed before the
  // package root so the longer specifier wins.
  '@dreamer/shared/web': fileURLToPath(
    new URL('../../packages/shared/src/web/index.ts', import.meta.url),
  ),
  '@dreamer/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)),
};

export default defineConfig({
  plugins: [react()],
  resolve: { alias },
  server: {
    // Creogen owns 5173; Dreamer runs beside it.
    port: 5183,
    strictPort: true,
  },
  preview: { port: 4183 },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        // Libraries change far less often than the app: separate chunks stay cached across releases.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'vendor-react';
          if (id.includes('react-router')) return 'vendor-router';
          if (id.includes('@tanstack')) return 'vendor-query';
          if (id.includes('zod')) return 'vendor-zod';
          return undefined;
        },
      },
    },
  },
});
