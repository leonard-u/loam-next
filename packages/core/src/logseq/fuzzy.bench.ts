import { bench, describe } from 'vitest';
import { fuzzyScore } from './fuzzy';
import { parseBlocks } from './blocks';
import { fileNameToPageName } from './page-name';
import { URI } from '../model/uri';
import { createLogseqTestGraph } from '../../test/test-utils';

/** Matching one query against every page name and block text */
describe('search all names and blocks [linear]', () => {
  for (const pages of [500, 1000, 2000, 4000]) {
    const { texts } = createLogseqTestGraph(pages);
    const candidates = Array.from(texts).flatMap(([path, text]) => [
      fileNameToPageName(URI.file(path).getName()),
      ...parseBlocks(text).map(block => block.content),
    ]);
    bench(`${pages} pages`, () => {
      for (const text of candidates) {
        fuzzyScore('garden', text);
      }
    });
  }
});
