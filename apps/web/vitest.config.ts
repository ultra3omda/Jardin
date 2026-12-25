import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  // Automatic JSX runtime (React 17+): allows .tsx tests to use JSX without
  // requiring `import React`. Without this, esbuild defaults to classic
  // React.createElement and tests using JSX without the import fail with
  // "React is not defined".
  esbuild: {
    jsx: 'automatic',
    jsxImportSource: 'react',
  },
  test: {
    globals: true,
    root: '.',
    include: [
      'lib/**/*.test.ts',
      'lib/**/*.test.tsx',
      'app/**/*.test.ts',
      'app/**/*.test.tsx',
      'components/**/*.test.ts',
      'components/**/*.test.tsx',
    ],
    // V0.7: jsdom enables React Testing Library for component tests. Node-only
    // tests (lib/*) still work under jsdom — jsdom provides window+document but
    // does not interfere with pure-logic assertions.
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    // A form filled in letter by letter takes seconds on a busy machine, and a runner of
    // GitHub is one. Not a goal for speed: only what ends a test that waits for ever.
    testTimeout: 30_000,
    // Lets a test use the real `@/i18n/routing`: next-intl imports `next/navigation` without its
    // extension, which only the bundlers accept.
    server: { deps: { inline: ['next-intl'] } },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['lib/**/*.ts', 'app/**/*.ts', 'app/**/*.tsx', 'components/**/*.tsx'],
      exclude: [
        '**/*.test.ts',
        '**/*.test.tsx',
        'lib/**/__tests__/**',
        'components/**/__tests__/**',
        'lib/test-utils/**',
      ],
      // CLAUDE.md mandates 70% min — matches apps/api/vitest.config.ts
      thresholds: {
        statements: 70,
        branches: 70,
        functions: 70,
        lines: 70,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
});
