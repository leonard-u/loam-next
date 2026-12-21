import { Uri, workspace } from 'vscode';
import { Logger, LogseqGraph, parseLogseqConfig } from '@foam/core';
import { fromVsCodeUri } from '../vscode/utils/vsc-utils';

let active: LogseqGraph | undefined;

/** The Logseq graph that is open, `undefined` in any other folder */
export const getLogseqGraph = (): LogseqGraph | undefined => active;

export const setLogseqGraph = (graph: LogseqGraph | undefined) => {
  active = graph;
};

/**
 * The Logseq graph that is open. Features only start once a graph is found,
 * so this throws only on a programming error.
 */
export const requireLogseqGraph = (): LogseqGraph => {
  if (!active) {
    throw new Error('Lovs: no Logseq graph is loaded');
  }
  return active;
};

/**
 * A folder is a graph when it holds `logseq/config.edn`. Only the first
 * workspace folder is looked at.
 */
export async function detectLogseqGraph(): Promise<LogseqGraph | undefined> {
  active = undefined;
  const folder = workspace.workspaceFolders?.[0];
  if (!folder || !workspace.getConfiguration('logseq').get('enable', true)) {
    return undefined;
  }
  try {
    const config = await workspace.fs.readFile(
      Uri.joinPath(folder.uri, 'logseq', 'config.edn')
    );
    active = new LogseqGraph(
      fromVsCodeUri(folder.uri),
      parseLogseqConfig(new TextDecoder().decode(config))
    );
    Logger.info('Logseq graph found', active.config);
  } catch {
    Logger.info('No logseq/config.edn, so not treated as a Logseq graph');
  }
  return active;
}

/** What Logseq keeps for itself or is told to ignore */
export const excludesOf = (graph: LogseqGraph): string[] => [
  '**/logseq/**',
  ...graph.config.hidden
    .filter(path => !path.startsWith('..'))
    .map(path => `**/${path}`),
];
