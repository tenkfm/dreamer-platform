import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

/**
 * Layers of apps/web/src, left to right. A layer may import only from layers to
 * its left, and a slice of another layer only through its public `index.ts`.
 */
const LAYERS = ['shared', 'data', 'entities', 'features', 'widgets', 'pages', 'app'];
const SLICED = ['entities', 'features', 'widgets', 'pages'];

const deepImports = SLICED.map((layer) => ({
  group: [`@/${layer}/*/*`],
  message: `Import ${layer} through the slice's public API (@/${layer}/<slice>).`,
}));

/** Slices of these layers are independent: they meet only in a layer above them. */
const ISOLATED = ['features', 'widgets', 'pages'];

const layerRules = LAYERS.map((layer, i) => ({
  files: [`apps/web/src/${layer}/**/*.{ts,tsx}`],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          ...deepImports,
          ...(ISOLATED.includes(layer)
            ? [
                {
                  group: [`@/${layer}/*`],
                  message: `A ${layer} slice may not import another ${layer} slice - compose them in a higher layer.`,
                },
              ]
            : []),
          ...LAYERS.slice(i + 1).map((upper) => ({
            group: [`@/${upper}`, `@/${upper}/**`],
            message: `"${layer}" sits below "${upper}": imports only point leftward (${LAYERS.join(' -> ')}).`,
          })),
        ],
      },
    ],
  },
}));

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/.astro/**',
      '**/build/**',
      '**/node_modules/**',
      '**/coverage/**',
      '**/.vite/**',
      '**/.adminjs/**',
      'apps/api/prisma/migrations/**',
      'apps/web/src/vite-env.d.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
      parserOptions: { ecmaVersion: 2023, sourceType: 'module' },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  // React rules apply to the web app only.
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  // The API: Node, Nest decorators, no React.
  {
    files: ['apps/api/**/*.ts'],
    rules: {
      // Nest injects by constructor parameter types; `import type` would erase them.
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },
  // k6 load scripts run in k6's own JavaScript runtime, with its globals.
  {
    files: ['apps/api/load/**/*.js'],
    languageOptions: {
      globals: { __ENV: 'readonly', __VU: 'readonly', __ITER: 'readonly', open: 'readonly' },
    },
  },
  ...layerRules,
  // Tests may reach into any layer to assemble what they exercise.
  {
    files: ['apps/web/src/**/*.spec.{ts,tsx}', 'apps/web/src/test/**'],
    rules: { 'no-restricted-imports': 'off' },
  },
  prettier,
);
