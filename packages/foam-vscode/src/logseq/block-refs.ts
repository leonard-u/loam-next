import * as vscode from 'vscode';
import {
  BlockRefSpan,
  Foam,
  LogseqGraph,
  URI,
  blockRefsIn,
  blockTreeMarkdown,
  ensureBlockId,
  fuzzyScore,
  newBlockId,
} from '@foam/core';
import { fromVsCodeUri, toVsCodeUri } from '../vscode/utils/vsc-utils';
import { BlockIndex, blockLabel } from './block-index';
import { applyOutlineEdit } from './outliner-keys';
import { BlockRefLookup } from './block-refs-markdown-it';

const ADD_ID = 'logseq.block-refs.add-id';
const MAX_ITEMS = 50;

/** The reference the position is on */
export function blockRefAt(
  document: vscode.TextDocument,
  position: vscode.Position
): BlockRefSpan | undefined {
  return blockRefsIn(document.lineAt(position.line).text).find(
    r => r.start <= position.character && position.character <= r.end
  );
}

export class BlockRefHoverProvider implements vscode.HoverProvider {
  constructor(private index: BlockIndex) {}

  provideHover(document: vscode.TextDocument, position: vscode.Position) {
    const ref = blockRefAt(document, position);
    if (!ref) {
      return undefined;
    }
    const range = new vscode.Range(
      position.line,
      ref.start,
      position.line,
      ref.end
    );
    const found = this.index.findBlock(ref.id);
    const text = found
      ? `${blockTreeMarkdown(found.page.blocks, found.block)}\n\n*${
          found.page.name
        }*`
      : 'No block has this ID.';
    return new vscode.Hover(new vscode.MarkdownString(text), range);
  }
}

export class BlockRefDefinitionProvider implements vscode.DefinitionProvider {
  constructor(private index: BlockIndex) {}

  provideDefinition(document: vscode.TextDocument, position: vscode.Position) {
    const ref = blockRefAt(document, position);
    const found = ref && this.index.findBlock(ref.id);
    return found
      ? new vscode.Location(
          toVsCodeUri(found.page.uri),
          new vscode.Range(found.block.line, 0, found.block.line, 0)
        )
      : undefined;
  }
}

/** Offers blocks after `((`, and gives the picked block an ID if it has none */
export class BlockRefCompletionProvider
  implements vscode.CompletionItemProvider
{
  constructor(private index: BlockIndex) {}

  async provideCompletionItems(
    document: vscode.TextDocument,
    position: vscode.Position
  ) {
    const line = document.lineAt(position.line).text;
    const typed = /\(\(([^()]*)$/.exec(line.slice(0, position.character));
    if (!typed) {
      return undefined;
    }
    const query = typed[1].trim();
    const start = position.character - typed[1].length;
    const closed = line.slice(position.character).startsWith('))');
    const range = new vscode.Range(
      position.line,
      start,
      position.line,
      position.character + (closed ? 2 : 0)
    );
    const here = fromVsCodeUri(document.uri);
    const found: Array<{ score: number; item: vscode.CompletionItem }> = [];
    for (const page of await this.index.getPages()) {
      for (const block of page.blocks) {
        const label = blockLabel(block);
        if (!label || block.isPageProperties) {
          continue;
        }
        const isHere = page.uri.isEqual(here) && block.line === position.line;
        const score = query ? fuzzyScore(query, label) : 0;
        if (score === null || isHere) {
          continue;
        }
        const id = block.properties.id ?? newBlockId();
        const item = new vscode.CompletionItem(
          label,
          vscode.CompletionItemKind.Reference
        );
        item.detail = page.name;
        item.filterText = typed[1];
        item.insertText = `${id}))`;
        item.range = range;
        if (!block.properties.id) {
          item.command = {
            title: 'Add block ID',
            command: ADD_ID,
            arguments: [toVsCodeUri(page.uri), block.line, id],
          };
        }
        found.push({ score, item });
      }
    }
    const items = found
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_ITEMS)
      .map(f => f.item);
    return new vscode.CompletionList(items, true);
  }
}

/** Writes `id:: <id>` to the block at `line`, unless it has an ID already */
export async function addBlockId(uri: vscode.Uri, line: number, id: string) {
  const document = await vscode.workspace.openTextDocument(uri);
  const lines = document.getText().split(/\r?\n/);
  const found = ensureBlockId(lines, { line, character: 0 }, id);
  if (!found?.edit) {
    return;
  }
  const wasDirty = document.isDirty;
  const edit = new vscode.WorkspaceEdit();
  edit.replace(
    uri,
    new vscode.Range(line, 0, line, document.lineAt(line).text.length),
    found.edit.lines.join(
      document.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n'
    )
  );
  await vscode.workspace.applyEdit(edit);
  if (!wasDirty) {
    await document.save();
  }
}

/** Copies `((id))` for the block at the cursor, giving it an ID if needed */
export async function copyBlockRef(editor: vscode.TextEditor) {
  const { line, character } = editor.selection.active;
  const lines = editor.document.getText().split(/\r?\n/);
  const found = ensureBlockId(lines, { line, character });
  if (!found) {
    return;
  }
  if (found.edit) {
    await applyOutlineEdit(editor, found.edit);
  }
  await vscode.env.clipboard.writeText(`((${found.id}))`);
  vscode.window.setStatusBarMessage('Block reference copied', 3000);
}

/** What the live preview shows in place of each reference */
export function blockRefDecorations(
  index: BlockIndex,
  lines: string[],
  ranges: vscode.Range[]
): vscode.DecorationOptions[] {
  return ranges.map(range => {
    const text = lines[range.start.line].slice(
      range.start.character,
      range.end.character
    );
    const [ref] = blockRefsIn(text);
    const found = ref && index.findBlock(ref.id);
    const label = found ? blockLabel(found.block) : 'Unknown block';
    return {
      range,
      renderOptions: {
        before: { contentText: ref?.embed ? `⧉ ${label}` : label },
      },
    };
  });
}

const previewHref = (uri: URI, line?: number) =>
  encodeURI(`/${vscode.workspace.asRelativePath(toVsCodeUri(uri), false)}`) +
  (line === undefined ? '' : `#L${line + 1}`);

/** Blocks and pages for the Markdown preview, from the index */
export function previewLookup(
  foam: Foam,
  graph: LogseqGraph,
  index: BlockIndex
): BlockRefLookup {
  return {
    block: id => {
      const found = index.findBlock(id);
      return (
        found && {
          label: blockLabel(found.block),
          markdown: blockTreeMarkdown(found.page.blocks, found.block),
          href: previewHref(found.page.uri, found.block.line),
        }
      );
    },
    page: name => {
      const resource = graph.findPage(foam.workspace, name);
      const page = resource && index.pageAt(resource.uri);
      return (
        page && {
          markdown: page.blocks
            .filter(b => !b.parent && !b.isPageProperties)
            .map(b => blockTreeMarkdown(page.blocks, b))
            .join('\n'),
          href: previewHref(page.uri),
        }
      );
    },
  };
}

export function registerBlockRefs(index: BlockIndex): vscode.Disposable[] {
  const selector = { language: 'markdown' };
  return [
    vscode.languages.registerHoverProvider(
      selector,
      new BlockRefHoverProvider(index)
    ),
    vscode.languages.registerDefinitionProvider(
      selector,
      new BlockRefDefinitionProvider(index)
    ),
    vscode.languages.registerCompletionItemProvider(
      selector,
      new BlockRefCompletionProvider(index),
      '('
    ),
    vscode.commands.registerCommand(ADD_ID, addBlockId),
    vscode.commands.registerTextEditorCommand(
      'logseq.copy-block-ref',
      editor => void copyBlockRef(editor)
    ),
  ];
}
