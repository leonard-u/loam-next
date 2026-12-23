import { bench, describe } from 'vitest';
import {
  Foam,
  LogseqGraph,
  MarkdownResourceProvider,
  PAGE_EXTENSION,
  bootstrap,
  createLogseqParserPlugin,
  createMarkdownParser,
} from '@lovs/core';
import { createLogseqTestGraph } from '@lovs/core/test';
import { BlockIndex } from './block-index';

/**
 * Building the block index of a whole graph, which the search and the queries
 * wait for the first time they are used. The workspace is loaded once per
 * size, the way the extension loads it; only the index is measured.
 */
const loaded = new Map<number, Promise<{ foam: Foam; graph: LogseqGraph }>>();

const load = (pages: number) => {
  if (!loaded.has(pages)) {
    const { root, graph, dataStore } = createLogseqTestGraph(pages);
    const parser = createMarkdownParser([createLogseqParserPlugin(graph)]);
    loaded.set(
      pages,
      bootstrap({
        roots: [root],
        dataStore,
        parser,
        providers: [
          new MarkdownResourceProvider(
            dataStore,
            parser,
            [PAGE_EXTENSION],
            'disabled'
          ),
        ],
        naming: graph,
        defaultExtension: PAGE_EXTENSION,
        timingLogLevel: 'off',
      }).then(foam => ({ foam, graph }))
    );
  }
  return loaded.get(pages);
};

describe('block index build [linear]', () => {
  for (const pages of [500, 1000, 2000, 4000]) {
    bench(`${pages} pages`, async () => {
      const { foam, graph } = await load(pages);
      const index = new BlockIndex(foam, graph);
      await index.getPages();
      index.dispose();
    });
  }
});
