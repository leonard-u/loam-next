import { bench, describe } from 'vitest';
import { parseBlocks } from './blocks';
import { createLogseqTestGraph } from '../../test/test-utils';

/**
 * Parsing the blocks of every page, which the block index does for each page
 * when the extension starts. Regressions are caught by
 * `perf-regression.test.ts`.
 */
describe('parseBlocks all pages [linear]', () => {
  for (const pages of [500, 1000, 2000, 4000]) {
    const texts = Array.from(createLogseqTestGraph(pages).texts.values());
    bench(`${pages} pages`, () => {
      for (const text of texts) {
        parseBlocks(text);
      }
    });
  }
});
