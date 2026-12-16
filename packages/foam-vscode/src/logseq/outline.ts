import * as vscode from 'vscode';
import {
  LogseqGraph,
  TASK_MARKERS,
  blockAt,
  markerAt,
  nextMarker,
  parseBlocks,
} from '@foam/core';

const isMarkdown = (document: vscode.TextDocument) =>
  document.languageId === 'markdown';

export class BlockFoldingProvider implements vscode.FoldingRangeProvider {
  provideFoldingRanges(document: vscode.TextDocument): vscode.FoldingRange[] {
    return parseBlocks(document.getText())
      .filter(b => !b.isPageProperties && b.treeEndLine > b.line)
      .map(b => new vscode.FoldingRange(b.line, b.treeEndLine));
  }
}

/** Folds the blocks marked `collapsed:: true`, innermost first */
export async function foldCollapsed(editor: vscode.TextEditor) {
  const lines = parseBlocks(editor.document.getText())
    .filter(b => b.collapsed && b.treeEndLine > b.line)
    .map(b => b.line)
    .reverse();
  if (lines.length && vscode.window.activeTextEditor === editor) {
    await vscode.commands.executeCommand('editor.fold', {
      selectionLines: lines,
    });
  }
}

/** Sets or removes `collapsed:: true` on the block at the cursor */
export async function toggleCollapsed(editor: vscode.TextEditor) {
  const { document } = editor;
  const block = blockAt(
    parseBlocks(document.getText()),
    editor.selection.active.line
  );
  if (!block || (!block.collapsed && !block.hasChildren)) {
    return;
  }
  if (block.collapsed) {
    await vscode.commands.executeCommand('editor.unfold', {
      selectionLines: [block.line],
    });
  }
  await editor.edit(edit => {
    if (!block.collapsed) {
      const { text } = document.lineAt(block.line);
      const indent = text.slice(0, block.indent);
      edit.insert(
        new vscode.Position(block.line, text.length),
        `\n${indent}  collapsed:: true`
      );
      return;
    }
    for (let line = block.line + 1; line <= block.endLine; line++) {
      if (/^\s*collapsed::\s*true\s*$/.test(document.lineAt(line).text)) {
        const before = document.lineAt(line - 1).range.end;
        edit.delete(new vscode.Range(before, document.lineAt(line).range.end));
        return;
      }
    }
  });
  if (!block.collapsed) {
    await vscode.commands.executeCommand('editor.fold', {
      selectionLines: [block.line],
    });
  }
}

/** Lines of the blocks the selections are in, each block once */
function selectedBlockLines(editor: vscode.TextEditor): number[] {
  const blocks = parseBlocks(editor.document.getText());
  const lines = new Set<number>();
  for (const selection of editor.selections) {
    for (let l = selection.start.line; l <= selection.end.line; l++) {
      const block = blockAt(blocks, l);
      if (block && !block.isPageProperties) {
        lines.add(block.line);
      }
    }
  }
  return Array.from(lines);
}

export async function setMarkers(
  editor: vscode.TextEditor,
  change: (current: string | undefined) => string | undefined
) {
  const { document } = editor;
  const lines = selectedBlockLines(editor);
  await editor.edit(edit => {
    for (const line of lines) {
      const { text } = document.lineAt(line);
      const { marker, start, end } = markerAt(text);
      const next = change(marker);
      if (next === marker) {
        continue;
      }
      // Without a marker, the space after it goes as well
      const space = text[end] === ' ' ? 1 : 0;
      if (!marker) {
        edit.insert(new vscode.Position(line, start), `${next} `);
      } else {
        edit.replace(
          new vscode.Range(line, start, line, next ? end : end + space),
          next ?? ''
        );
      }
    }
  });
}

const decorations = {
  active: ['DOING', 'NOW', 'IN-PROGRESS', 'STARTED'],
  open: ['TODO', 'LATER', 'WAITING', 'WAIT'],
  closed: ['DONE', 'CANCELED', 'CANCELLED'],
};

export function registerOutline(graph: LogseqGraph): vscode.Disposable[] {
  const styles = {
    active: vscode.window.createTextEditorDecorationType({
      color: new vscode.ThemeColor('charts.orange'),
      fontWeight: 'bold',
    }),
    open: vscode.window.createTextEditorDecorationType({
      color: new vscode.ThemeColor('charts.blue'),
      fontWeight: 'bold',
    }),
    closed: vscode.window.createTextEditorDecorationType({ opacity: '0.55' }),
    // What Logseq hides
    internal: vscode.window.createTextEditorDecorationType({ opacity: '0.35' }),
  };

  const decorate = (editor: vscode.TextEditor | undefined) => {
    if (!editor || !isMarkdown(editor.document)) {
      return;
    }
    const { document } = editor;
    const ranges: Record<keyof typeof styles, vscode.Range[]> = {
      active: [],
      open: [],
      closed: [],
      internal: [],
    };
    for (const block of parseBlocks(document.getText())) {
      const { text } = document.lineAt(block.line);
      const { marker, start, end } = markerAt(text);
      if (marker && block.marker) {
        const closed = decorations.closed.includes(marker);
        const kind = closed
          ? 'closed'
          : decorations.active.includes(marker)
          ? 'active'
          : 'open';
        ranges[kind].push(
          new vscode.Range(
            block.line,
            start,
            block.line,
            closed ? text.length : end
          )
        );
      }
      for (let line = block.line + 1; line <= block.endLine; line++) {
        const { text: own } = document.lineAt(line);
        if (/^\s*(collapsed|id)::|^\s*(:LOGBOOK:|CLOCK:|:END:)/.test(own)) {
          ranges.internal.push(new vscode.Range(line, 0, line, own.length));
        }
      }
    }
    for (const kind of Object.keys(styles) as Array<keyof typeof styles>) {
      editor.setDecorations(styles[kind], ranges[kind]);
    }
  };

  // Folded once per opening, so that what is unfolded by hand stays so
  const folded = new Set<string>();
  const show = async (editor: vscode.TextEditor | undefined) => {
    decorate(editor);
    if (editor && isMarkdown(editor.document)) {
      const key = editor.document.uri.toString();
      if (!folded.has(key)) {
        folded.add(key);
        await foldCollapsed(editor);
      }
    }
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  show(vscode.window.activeTextEditor);

  return [
    ...Object.values(styles),
    { dispose: () => clearTimeout(timer) },
    vscode.window.onDidChangeActiveTextEditor(show),
    vscode.workspace.onDidCloseTextDocument(d =>
      folded.delete(d.uri.toString())
    ),
    vscode.workspace.onDidChangeTextDocument(e => {
      const editor = vscode.window.activeTextEditor;
      if (editor && e.document === editor.document) {
        clearTimeout(timer);
        timer = setTimeout(() => decorate(editor), 150);
      }
    }),
    vscode.languages.registerFoldingRangeProvider(
      { language: 'markdown' },
      new BlockFoldingProvider()
    ),
    vscode.commands.registerTextEditorCommand('logseq.toggle-collapsed', e =>
      toggleCollapsed(e)
    ),
    vscode.commands.registerTextEditorCommand('logseq.cycle-task', e =>
      setMarkers(e, m => nextMarker(m, graph.config.workflow))
    ),
    vscode.commands.registerCommand('logseq.set-task', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || !isMarkdown(editor.document)) {
        return;
      }
      const none = 'No marker';
      const picked = await vscode.window.showQuickPick([...TASK_MARKERS, none]);
      if (picked) {
        await setMarkers(editor, () => (picked === none ? undefined : picked));
      }
    }),
  ];
}
