import { FileSystemError, Uri, workspace } from 'vscode';
import { Logger, LogseqGraph, parseLogseqConfig } from '@lovs/core';
import { fromVsCodeUri } from '../vscode/utils/vsc-utils';
import { findGraphFolder } from './graph-folder';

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
 * The graph in the first workspace folder that holds `logseq/config.edn`.
 * Throws `UnreadableGraphConfig` when a folder has one that cannot be read.
 */
export async function detectLogseqGraph(): Promise<LogseqGraph | undefined> {
  active = undefined;
  const found = await findGraphFolder(
    workspace.workspaceFolders ?? [],
    async folder => {
      const file = Uri.joinPath(folder.uri, 'logseq', 'config.edn');
      try {
        await workspace.fs.stat(file);
      } catch (e) {
        if (e instanceof FileSystemError && e.code === 'FileNotFound') {
          return undefined;
        }
        throw e;
      }
      return new TextDecoder().decode(await workspace.fs.readFile(file));
    }
  );
  if (found) {
    active = new LogseqGraph(
      fromVsCodeUri(found.folder.uri),
      parseLogseqConfig(found.config)
    );
    Logger.info('Logseq graph found', active.config);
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
