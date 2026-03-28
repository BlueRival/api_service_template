import os from 'os';
import { defineConfig, configDefaults } from 'vitest/config';
import * as swc from '@swc/core';

// Define test patterns
const patterns: Record<string, string[]> = {
  unit: ['src/**/*.spec.ts'],
  e2e: ['test/e2e/**/*.e2e-spec.ts'],
  all: ['src/**/*.spec.ts', 'test/e2e/**/*.e2e-spec.ts'],
};

// Get pattern from environment or default to all
const targetTests = process.env.TARGET_TESTS || 'all';

if (!(targetTests in patterns)) {
  throw new Error(`Invalid target tests: ${targetTests}`);
}

const include: string[] = patterns[targetTests];

// Coverage exclude patterns
const coverageExclude = [
  ...(configDefaults.coverage.exclude ?? []),
  'scripts/**',
  'utils/**',
  'src/run.ts', // we can't test this because its an executor
];

// Set threshold value based on test type: 90 for unit/all, 50 for e2e until we can get the e2e test coverage up
const thresholdValue = targetTests === 'e2e' ? 50 : 90;

export default defineConfig({
  test: {
    retry: 0,
    minWorkers: 1,
    maxWorkers: Math.min(os.cpus().length, 20),
    include,
    exclude: [...configDefaults.exclude, 'dist', 'node_modules'],
    environment: 'node',
    globals: true,
    reporters: ['verbose'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov', 'json'],
      include: ['src'],
      exclude: coverageExclude,
      thresholds: {
        lines: thresholdValue,
        functions: thresholdValue,
        branches: thresholdValue,
      },
    },
  },
  esbuild: false, // Disable esbuild since we're using SWC
  plugins: [
    {
      name: 'swc',
      transform(code, id) {
        if (!/\.tsx?$/.test(id)) return null;
        return swc.transform(code, {
          filename: id,
          jsc: {
            parser: {
              syntax: 'typescript',
              tsx: false,
              decorators: true,
            },
            target: 'es2022',
            transform: {
              decoratorMetadata: true, // Essential for NestJS
            },
          },
          module: {
            type: 'es6', // For ESM output
          },
          sourceMaps: true,
        });
      },
    },
  ],
});
