import { ExtensionContext, commands, languages } from 'vscode';
import { Foam } from '@foam/core';
import { getLogseqGraph } from './active-graph';
import { BlockIndex } from './block-index';
import { registerJournal } from './journal';
import { registerOutline } from './outline';
import { QueryLensProvider } from './queries';
import { registerSearch } from './search';
import { registerTables } from './tables';
import { registerTimestamp } from './timestamp';

export default async function activate(
  context: ExtensionContext,
  foamPromise: Promise<Foam>
) {
  const foam = await foamPromise;
  const graph = getLogseqGraph();
  commands.executeCommand('setContext', 'logseq.active', graph !== undefined);
  if (!graph) {
    return;
  }
  const index = new BlockIndex(foam, graph);
  context.subscriptions.push(
    index,
    ...registerSearch(index),
    ...registerJournal(foam, graph),
    ...registerOutline(graph),
    ...registerTables(),
    ...registerTimestamp(),
    languages.registerCodeLensProvider(
      { language: 'markdown' },
      new QueryLensProvider(index)
    )
  );
}
