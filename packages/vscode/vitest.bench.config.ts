import { defineConfig } from 'vitest/config';
import path from 'path';
import { fileURLToPath } from 'url';
import { PERF_CURRENT } from './src/perf-paths';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

/**
 * Config for performance benchmarks (`*.bench.ts`) in this package. Mirrors
 * core's bench setup (see packages/core/vitest.bench.config.ts):
 * `vitest bench` measures with tinybench and writes JSON to out/perf/; a
 * separate pure test (`perf-regression.test.ts`) reads the baseline + current
 * JSON and fails CI on a >2x regression.
 *
 * Benchmarks here must NOT depend on vscode (the mock's timing is not
 * representative). The alias is kept only so `@lovs/core` resolves to source.
 *
 * The perf JSON paths live in src/perf-paths.ts so perf-regression.test.ts can
 * import them without reaching across the tsc rootDir boundary into this config
 * (core keeps them inline because it excludes test files from tsc).
 */
export default defineConfig({
  resolve: {
    alias: {
      // Order matters: longer prefix first, otherwise `@lovs/core/test`
      // matches the `@lovs/core` alias and resolves to `src/index.ts/test`.
      '@lovs/core/test': path.join(__dirname, '../core/test/test-utils.ts'),
      '@lovs/core': path.join(__dirname, '../core/src/index.ts'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    benchmark: {
      include: ['src/**/*.bench.ts'],
      exclude: ['node_modules/**'],
      outputJson: PERF_CURRENT,
    },
    // Benchmarks must not share a process — run serially for stable timings.
    fileParallelism: false,
  },
});
