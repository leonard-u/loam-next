import * as vscode from 'vscode';
import {
  PreviewSpan,
  blockAt,
  inCodeFence,
  parseBlocks,
  previewSpans,
} from '@foam/core';
import { BlockIndex } from './block-index';
import { blockRefDecorations } from './block-refs';

type Kind = PreviewSpan['kind'];

const SETTING = 'livePreview';

/** The lines shown as they are written: those of the blocks being edited */
export function rawLines(
  lines: string[],
  selections: readonly vscode.Selection[]
): Set<number> {
  const blocks = parseBlocks(lines.join('\n'));
  const raw = new Set<number>();
  for (const s of selections) {
    for (let line = s.start.line; line <= s.end.line; line++) {
      const block = blockAt(blocks, line);
      const [from, to] = block ? [block.line, block.endLine] : [line, line];
      for (let l = from; l <= Math.max(to, line); l++) {
        raw.add(l);
      }
    }
  }
  return raw;
}

/** What the preview shows for the given lines, by kind */
export function previewRanges(
  lines: string[],
  raw: Set<number>,
  from = 0,
  to = lines.length - 1
): Map<Kind, vscode.Range[]> {
  const ranges = new Map<Kind, vscode.Range[]>();
  let fenced = inCodeFence(lines, from);
  for (let line = from; line <= Math.min(to, lines.length - 1); line++) {
    const text = lines[line];
    const isFence = /^\s*(?:-\s+)?(```|~~~)/.test(text);
    if (!fenced && !raw.has(line)) {
      // On the line that opens code, only the bullet is drawn
      const spans = previewSpans(text).filter(
        s => !isFence || s.kind === 'bullet'
      );
      for (const span of spans) {
        const list = ranges.get(span.kind) ?? [];
        list.push(new vscode.Range(line, span.start, line, span.end));
        ranges.set(span.kind, list);
      }
    }
    if (isFence) {
      fenced = !fenced;
    }
  }
  return ranges;
}

export function registerLivePreview(index: BlockIndex): vscode.Disposable[] {
  const link = new vscode.ThemeColor('textLink.foreground');
  const styles: Record<Kind, vscode.TextEditorDecorationType> = {
    // Hidden from view; the text stays as it is written. Shrunk rather than
    // taken out of the layout, so that VS Code can still place things by it,
    // such as a code lens above the bullet.
    hide: vscode.window.createTextEditorDecorationType({
      textDecoration: 'none; font-size: 0;',
    }),
    bullet: vscode.window.createTextEditorDecorationType({
      textDecoration: 'none; font-size: 0;',
      before: {
        contentText: '•',
        color: new vscode.ThemeColor('editorLineNumber.activeForeground'),
      },
    }),
    link: vscode.window.createTextEditorDecorationType({ color: link }),
    tag: vscode.window.createTextEditorDecorationType({
      color: link,
      opacity: '0.85',
    }),
    bold: vscode.window.createTextEditorDecorationType({ fontWeight: 'bold' }),
    italic: vscode.window.createTextEditorDecorationType({
      fontStyle: 'italic',
    }),
    strike: vscode.window.createTextEditorDecorationType({
      textDecoration: 'line-through',
    }),
    highlight: vscode.window.createTextEditorDecorationType({
      backgroundColor: new vscode.ThemeColor(
        'editor.findMatchHighlightBackground'
      ),
    }),
    code: vscode.window.createTextEditorDecorationType({
      backgroundColor: new vscode.ThemeColor('textCodeBlock.background'),
    }),
    heading: vscode.window.createTextEditorDecorationType({
      fontWeight: 'bold',
      color: new vscode.ThemeColor('textPreformat.foreground'),
    }),
    property: vscode.window.createTextEditorDecorationType({
      opacity: '0.6',
    }),
    // The block's text stands in for `((id))`
    blockref: vscode.window.createTextEditorDecorationType({
      textDecoration: 'none; font-size: 0;',
      before: {
        color: link,
        textDecoration: 'underline dotted',
      },
    }),
  };
  const enabled = () =>
    vscode.workspace.getConfiguration('logseq').get<boolean>(SETTING, true);

  let shownRaw = '';
  const render = (editor: vscode.TextEditor | undefined, force = false) => {
    if (!editor || editor.document.languageId !== 'markdown') {
      return;
    }
    const lines = editor.document.getText().split(/\r?\n/);
    const raw = rawLines(lines, editor.selections);
    const key = `${editor.document.uri}:${editor.document.version}:${[
      ...raw,
    ].join(',')}`;
    if (!force && key === shownRaw) {
      return;
    }
    shownRaw = key;
    const ranges = enabled()
      ? previewRanges(lines, raw)
      : new Map<Kind, vscode.Range[]>();
    for (const kind of Object.keys(styles) as Kind[]) {
      const found = ranges.get(kind) ?? [];
      editor.setDecorations(
        styles[kind],
        kind === 'blockref' ? blockRefDecorations(index, lines, found) : found
      );
    }
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  render(vscode.window.activeTextEditor, true);
  return [
    ...Object.values(styles),
    { dispose: () => clearTimeout(timer) },
    vscode.window.onDidChangeActiveTextEditor(e => render(e, true)),
    index.onDidRefresh(() =>
      vscode.window.visibleTextEditors.forEach(ed => render(ed, true))
    ),
    vscode.window.onDidChangeTextEditorSelection(e => render(e.textEditor)),
    vscode.workspace.onDidChangeTextDocument(e => {
      const editor = vscode.window.activeTextEditor;
      if (editor?.document === e.document) {
        clearTimeout(timer);
        timer = setTimeout(() => render(editor), 80);
      }
    }),
    vscode.workspace.onDidChangeConfiguration(e => {
      if (e.affectsConfiguration(`logseq.${SETTING}`)) {
        vscode.window.visibleTextEditors.forEach(ed => render(ed, true));
      }
    }),
    vscode.commands.registerCommand('logseq.toggle-live-preview', () =>
      vscode.workspace
        .getConfiguration('logseq')
        .update(SETTING, !enabled(), vscode.ConfigurationTarget.Global)
    ),
  ];
}
