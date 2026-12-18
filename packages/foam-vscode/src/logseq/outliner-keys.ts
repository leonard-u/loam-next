import * as vscode from 'vscode';
import {
  OutlineEdit,
  backspaceInBlock,
  enterInBlock,
  moveBlock,
  shiftBlocks,
  softBreak,
} from '@foam/core';

const linesOf = (document: vscode.TextDocument) =>
  document.getText().split(/\r?\n/);

export async function applyOutlineEdit(
  editor: vscode.TextEditor,
  edit: OutlineEdit
) {
  const { document } = editor;
  const eol = document.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n';
  const range = new vscode.Range(
    edit.start,
    0,
    edit.end,
    document.lineAt(edit.end).text.length
  );
  await editor.edit(builder => builder.replace(range, edit.lines.join(eol)), {
    undoStopBefore: true,
    undoStopAfter: true,
  });
  const cursor = new vscode.Position(edit.cursor.line, edit.cursor.character);
  const anchor = edit.anchor
    ? new vscode.Position(edit.anchor.line, edit.anchor.character)
    : cursor;
  editor.selection = new vscode.Selection(anchor, cursor);
  editor.revealRange(new vscode.Range(cursor, cursor));
}

const position = (p: vscode.Position) => ({
  line: p.line,
  character: p.character,
});

/** Runs an outliner action, or what the key does anyway when it does not apply */
async function outline(
  editor: vscode.TextEditor,
  plan: (lines: string[]) => OutlineEdit | null,
  fallback: () => Thenable<unknown>
) {
  const edit = plan(linesOf(editor.document));
  return edit ? applyOutlineEdit(editor, edit) : fallback();
}

export async function indentOrOutdent(
  editor: vscode.TextEditor,
  direction: 1 | -1
) {
  const { selection } = editor;
  // A selection that ends at the start of a line leaves that line out
  const last =
    selection.end.line > selection.start.line && selection.end.character === 0
      ? selection.end.line - 1
      : selection.end.line;
  return outline(
    editor,
    lines =>
      shiftBlocks(
        lines,
        selection.start.line,
        last,
        direction,
        position(selection.active),
        selection.isEmpty ? undefined : position(selection.anchor)
      ),
    // Outside a block, or where Logseq would not shift: nothing to do for
    // blocks, the usual Tab elsewhere
    async () => {
      if (
        !/^\s*-(\s|$)/.test(editor.document.lineAt(selection.start.line).text)
      ) {
        return vscode.commands.executeCommand(
          direction === 1 ? 'tab' : 'outdent'
        );
      }
    }
  );
}

export function registerOutliner(): vscode.Disposable[] {
  const register = vscode.commands.registerTextEditorCommand;
  const type = (text: string) => () =>
    vscode.commands.executeCommand('default:type', { text });
  return [
    register('logseq.outliner.indent', e => indentOrOutdent(e, 1)),
    register('logseq.outliner.outdent', e => indentOrOutdent(e, -1)),
    register('logseq.outliner.move-up', e =>
      outline(
        e,
        lines =>
          moveBlock(
            lines,
            e.selection.start.line,
            e.selection.end.line,
            -1,
            position(e.selection.active)
          ),
        async () => undefined
      )
    ),
    register('logseq.outliner.move-down', e =>
      outline(
        e,
        lines =>
          moveBlock(
            lines,
            e.selection.start.line,
            e.selection.end.line,
            1,
            position(e.selection.active)
          ),
        async () => undefined
      )
    ),
    register('logseq.outliner.enter', e =>
      outline(
        e,
        lines => enterInBlock(lines, position(e.selection.active)),
        type('\n')
      )
    ),
    register('logseq.outliner.soft-break', e =>
      outline(
        e,
        lines => softBreak(lines, position(e.selection.active)),
        type('\n')
      )
    ),
    register('logseq.outliner.backspace', e =>
      outline(
        e,
        lines => backspaceInBlock(lines, position(e.selection.active)),
        () => vscode.commands.executeCommand('deleteLeft')
      )
    ),
  ];
}
