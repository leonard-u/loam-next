import * as vscode from 'vscode';
import {
  Foam,
  MarkdownLink,
  Position,
  Range,
  URI,
  pageKey,
} from '@lovs/core';
import { requireLogseqGraph } from '../../../logseq/active-graph';
import { renamePage } from '../../../logseq/rename';
import {
  fromVsCodeUri,
  toVsCodeRange,
} from '../../utils/vsc-utils';

export default async function activate(
  context: vscode.ExtensionContext,
  foamPromise: Promise<Foam>
) {
  const foam = await foamPromise;

  context.subscriptions.push(
    vscode.languages.registerRenameProvider(
      'markdown',
      new NoteRenameProvider(foam)
    )
  );
}

/**
 * Renames the note a wikilink points at. The edit is the file rename alone:
 * the links are rewritten by whoever listens for it — Foam's own sync for
 * wikilinks, VS Code's `markdown.updateLinksOnFileMove` for markdown links —
 * exactly as they are when the rename starts in the explorer.
 */
export class NoteRenameProvider implements vscode.RenameProvider {
  constructor(private foam: Foam) {}

  async prepareRename(
    document: vscode.TextDocument,
    position: vscode.Position,
    _token: vscode.CancellationToken
  ): Promise<{ range: vscode.Range; placeholder: string }> {
    const target = this.getNoteAtPosition(document, position);
    if (!target) {
      throw new Error('Cannot rename: cursor is not on a note');
    }
    return {
      range: toVsCodeRange(target.range),
      placeholder: document.getText(toVsCodeRange(target.range)),
    };
  }

  provideRenameEdits(
    document: vscode.TextDocument,
    position: vscode.Position,
    newName: string,
    _token: vscode.CancellationToken
  ): vscode.ProviderResult<vscode.WorkspaceEdit> {
    const target = this.getNoteAtPosition(document, position);
    if (!target) {
      throw new Error('Cannot rename: cursor is not on a note');
    }

    // Renamed, moved or merged as Logseq does; nothing is left for VS Code
    const graph = requireLogseqGraph();
    const page = this.foam.workspace.find(target.uri);
    return renamePage(this.foam, graph, graph.pageName(page), newName).then(
      () => new vscode.WorkspaceEdit()
    );
  }

  /**
   * The page a wikilink under the cursor points at, with the range of its
   * name. A link to a page that does not exist has no file to rename, and a
   * link by an alias is not the page's name, so both report nothing.
   */
  private getNoteAtPosition(
    document: vscode.TextDocument,
    position: vscode.Position
  ): { uri: URI; range: Range } | undefined {
    const uri = fromVsCodeUri(document.uri);
    const known = this.foam.workspace.find(uri);
    if (known?.type !== 'note' || !known.uri.isEqual(uri)) {
      return undefined;
    }
    // Parsed here rather than taken from the workspace, which holds the note
    // as it was last saved and so reports stale ranges while it is edited
    const resource = this.foam.services.parser.parse(uri, document.getText());
    const foamPosition = Position.create(position.line, position.character);
    const link = resource.links.find(l =>
      Range.containsPosition(l.range, foamPosition)
    );
    const targetRange = link && MarkdownLink.getTargetRange(link);
    if (!targetRange || !Range.containsPosition(targetRange, foamPosition)) {
      return undefined;
    }
    const resolved = this.foam.workspace.resolveLink(resource, link);
    if (resolved.isPlaceholder()) {
      return undefined;
    }
    // A section or block the link names belongs to the note, not to the file
    // being renamed, and would otherwise end up in the new path and in every
    // link rewritten to it
    const target = resolved.with({ fragment: '' });
    const graph = requireLogseqGraph();
    const page = this.foam.workspace.find(target);
    // Not by an alias: the box would offer it as the page's name
    return page &&
      pageKey(graph.pageName(page)) ===
        pageKey(document.getText(toVsCodeRange(targetRange)))
      ? { uri: target, range: targetRange }
      : undefined;
  }
}
