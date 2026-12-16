import * as vscode from 'vscode';
import { Foam, LogseqGraph, URI } from '@foam/core';
import { fromVsCodeUri, toVsCodeUri } from '../vscode/utils/vsc-utils';

/** Opens a page's file, creating it with an empty block when it is missing */
export async function openOrCreatePage(uri: URI) {
  const target = toVsCodeUri(uri);
  let isNew = false;
  try {
    await vscode.workspace.fs.stat(target);
  } catch {
    isNew = true;
    await vscode.workspace.fs.writeFile(target, new TextEncoder().encode('- '));
  }
  const editor = await vscode.window.showTextDocument(target);
  if (isNew) {
    const end = new vscode.Position(0, 2);
    editor.selection = new vscode.Selection(end, end);
  }
  return editor;
}

/** The existing journal closest before (-1) or after (1) `from` */
export function adjacentJournal(
  foam: Foam,
  graph: LogseqGraph,
  from: Date,
  direction: -1 | 1
): URI | undefined {
  return foam.workspace
    .list()
    .map(r => ({ uri: r.uri, time: graph.journalDate(r.uri)?.getTime() }))
    .filter(
      j =>
        j.time !== undefined && Math.sign(j.time - from.getTime()) === direction
    )
    .sort((a, b) => (a.time - b.time) * direction)[0]?.uri;
}

export function registerJournal(
  foam: Foam,
  graph: LogseqGraph
): vscode.Disposable[] {
  const go = (direction: -1 | 1) => async () => {
    const open = vscode.window.activeTextEditor?.document.uri;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const from = (open && graph.journalDate(fromVsCodeUri(open))) ?? today;
    const uri = adjacentJournal(foam, graph, from, direction);
    if (!uri) {
      vscode.window.showInformationMessage(
        `Logseq: No ${direction < 0 ? 'earlier' : 'later'} journal.`
      );
      return;
    }
    await vscode.window.showTextDocument(toVsCodeUri(uri));
  };
  return [
    vscode.commands.registerCommand('logseq.previous-journal', go(-1)),
    vscode.commands.registerCommand('logseq.next-journal', go(1)),
  ];
}
