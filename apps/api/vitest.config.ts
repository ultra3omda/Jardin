import { availableParallelism } from 'node:os';

import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

/**
 * Files run at the same time, each worker on its own copy of the test database. PostgreSQL and
 * Vitest itself need a processor too, and more of them would run out of connections.
 */
const WORKERS = Math.min(4, Math.max(1, availableParallelism() - 1));

export default defineConfig({
  test: {
    globals: true,
    root: '.',
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
    globalSetup: ['./test/support/databases.ts'],
    setupFiles: ['./test/support/own-database.ts'],
    maxWorkers: WORKERS,
    minWorkers: 1,
    // Reading a workbook or opening a school takes seconds on a busy machine, and a runner
    // of GitHub is one. Not a goal for speed: only what ends a test that waits for ever.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html'],
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.spec.ts',
        'src/main.ts',
        'src/**/*.module.ts',
        'src/**/dto/**',
        'src/**/index.ts',
      ],
      thresholds: {
        statements: 70,
        branches: 70,
        functions: 70,
        lines: 70,
      },
    },
  },
  plugins: [
    swc.vite({
      module: { type: 'es6' },
      // V1.5 — email templates are .tsx that use the new JSX runtime
      // (matches `"jsx": "react-jsx"` in tsconfig.json). Without this,
      // SWC defaults to classic runtime and emits React.createElement
      // calls without a React import — vitest blows up with
      // "ReferenceError: React is not defined".
      jsc: {
        parser: {
          syntax: 'typescript',
          tsx: true,
          decorators: true,
          dynamicImport: true,
        },
        transform: {
          legacyDecorator: true,
          decoratorMetadata: true,
          react: { runtime: 'automatic' },
        },
      },
    }),
  ],
});
