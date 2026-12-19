/*global markdownit:readonly*/

import { ExtensionContext, commands, languages } from 'vscode';
import { Foam } from '@foam/core';
import { fromVsCodeUri } from '../vscode/utils/vsc-utils';
import { getLogseqGraph } from './active-graph';
import { BlockIndex } from './block-index';
import { registerJournal } from './journal';
import { registerOutline } from './outline';
import { QueryLensProvider } from './queries';
import { registerSearch } from './search';
import { registerTables } from './tables';
import { registerTimestamp } from './timestamp';
import { registerPlanning } from './planning';
import { registerAssets } from './assets';
import { previewLookup, registerBlockRefs } from './block-refs';
import { markdownItBlockRefs } from './block-refs-markdown-it';
import { registerAgenda } from './agenda-view';
import { registerCalendar } from './calendar-view';
import { openOrCreatePage, setJournalText } from './journal';
import { registerNamespaces } from './namespace-view';
import { registerPomodoro } from './pomodoro';
import { registerRename } from './rename';
import { registerOutliner } from './outliner-keys';
import { registerLivePreview } from './live-preview';
import { registerPageViews } from './page-views';
import { journalText, registerTemplates } from './templates';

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
  // Kept current, for what needs blocks at once: references, the previews
  let refresh: ReturnType<typeof setTimeout> | undefined;
  const catchUp = () => {
    clearTimeout(refresh);
    refresh = setTimeout(() => void index.getPages(), 300);
  };
  catchUp();
  setJournalText(date => journalText(foam, graph, index, date));
  const openPage = (name: string) =>
    openOrCreatePage(
      graph.findPage(foam.workspace, name)?.uri ?? graph.uriForNewPage(name)
    );
  const openJournal = (date: Date) => openOrCreatePage(graph.journalUri(date));
  context.subscriptions.push(
    index,
    index.onDidChange(catchUp),
    index.onDidRefresh(() =>
      commands.executeCommand('markdown.preview.refresh')
    ),
    { dispose: () => clearTimeout(refresh) },
    ...registerSearch(
      index,
      context.workspaceState,
      openPage,
      uri => foam.workspace.find(fromVsCodeUri(uri))?.type === 'note'
    ),
    ...registerJournal(foam, graph),
    ...registerOutline(graph),
    ...registerTables(),
    ...registerTimestamp(),
    ...registerPlanning(),
    ...registerAssets(graph.root),
    ...registerBlockRefs(index),
    ...registerTemplates(foam, graph, index),
    ...registerAgenda(index, graph),
    ...registerCalendar(foam, graph, openJournal),
    ...registerNamespaces(foam, graph, openPage),
    ...registerPomodoro(),
    ...registerRename(foam, graph),
    ...registerOutliner(),
    ...registerLivePreview(index),
    ...registerPageViews(foam, graph, index, context.workspaceState),
    languages.registerCodeLensProvider(
      { language: 'markdown' },
      new QueryLensProvider(index)
    )
  );
  const lookup = previewLookup(foam, graph, index);
  return {
    extendMarkdownIt: (md: markdownit) => markdownItBlockRefs(md, lookup),
  };
}
