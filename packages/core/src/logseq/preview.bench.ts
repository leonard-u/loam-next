import { bench, describe } from 'vitest';
import { parseBlocks } from './blocks';
import { previewSpans } from './preview';

/**
 * What live preview does on every selection change: parse the page's blocks,
 * then find the spans to style on every line.
 */
const BLOCK = [
  '- TODO Water the plants for [[Garden]] #home',
  '  priority:: high',
  '\t- See ((00000000-0000-4000-8000-000000000001)) and **bold** text',
  '\t- DONE Buy seeds from [[Shop/Seeds]]',
];

describe('live preview of one page [linear]', () => {
  for (const lines of [250, 500, 1000, 2000]) {
    const page = Array.from(
      { length: lines },
      (_, i) => BLOCK[i % BLOCK.length]
    );
    const text = page.join('\n');
    bench(`${lines} lines`, () => {
      parseBlocks(text);
      for (const line of page) {
        previewSpans(line);
      }
    });
  }
});
