import * as vscode from 'vscode';
import {
  MarkdownTable,
  cellAtPosition,
  findTable,
  formatTable,
} from '@foam/core';

const IN_TABLE = 'logseq.inTable';

const linesOf = (document: vscode.TextDocument) =>
  document.getText().split(/\r?\n/);

/** Replaces the table and selects the content of a cell */
async function write(
  editor: vscode.TextEditor,
  table: MarkdownTable,
  row: number,
  column: number
) {
  const { document } = editor;
  const formatted = formatTable(table);
  const range = new vscode.Range(
    table.startLine,
    0,
    table.endLine,
    document.lineAt(table.endLine).text.length
  );
  const eol = document.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n';
  const text = formatted.lines.join(eol);
  if (document.getText(range) !== text) {
    await editor.edit(edit => edit.replace(range, text));
  }
  const { line, start, end } = formatted.cell(
    Math.min(row, formatted.rowCount - 1),
    Math.min(column, formatted.columnCount - 1)
  );
  editor.selection = new vscode.Selection(line, start, line, end);
}

function locate(editor: vscode.TextEditor) {
  const lines = linesOf(editor.document);
  const { line, character } = editor.selection.active;
  const table = findTable(lines, line);
  return table
    ? { table, ...cellAtPosition(table, lines[line], line, character) }
    : undefined;
}

export async function formatTableAtCursor(editor: vscode.TextEditor) {
  const at = locate(editor);
  if (at) {
    await write(editor, at.table, at.row, at.column);
  }
}

/** Goes to the next or previous cell; the last cell leads to a new row */
export async function moveCell(editor: vscode.TextEditor, step: 1 | -1) {
  const at = locate(editor);
  if (!at) {
    return;
  }
  const columns = formatTable(at.table).columnCount;
  const target = at.row * columns + at.column + step;
  if (target < 0) {
    return;
  }
  const row = Math.floor(target / columns);
  if (row >= at.table.rows.length) {
    at.table.rows.push(Array(columns).fill(''));
  }
  await write(editor, at.table, row, target % columns);
}

async function insertTable(editor: vscode.TextEditor) {
  const { line } = editor.selection.active;
  const { text } = editor.document.lineAt(line);
  const bullet = /^(\s*)-\s*$/.exec(text);
  const first = bullet ? `${bullet[1]}- ` : /^\s*/.exec(text)[0];
  const rest = bullet ? `${bullet[1]}  ` : first;
  if (!bullet && text.trim()) {
    vscode.window.showInformationMessage(
      'Logseq: Put the cursor in an empty block first.'
    );
    return;
  }
  await editor.edit(edit =>
    edit.replace(
      editor.document.lineAt(line).range,
      [
        `${first}| A   | B   |`,
        `${rest}| --- | --- |`,
        `${rest}|     |     |`,
      ].join('\n')
    )
  );
  editor.selection = new vscode.Selection(
    line,
    first.length + 2,
    line,
    first.length + 3
  );
}

async function addColumn(editor: vscode.TextEditor) {
  const at = locate(editor);
  if (!at) {
    return;
  }
  const { table, row, column } = at;
  table.alignments.splice(column + 1, 0, 'none');
  table.rows.forEach(r => {
    while (r.length <= column) {
      r.push('');
    }
    r.splice(column + 1, 0, '');
  });
  await write(editor, table, row, column + 1);
}

export function registerTables(): vscode.Disposable[] {
  let known: boolean | undefined;
  const update = (editor: vscode.TextEditor | undefined) => {
    const { document, selection } = editor ?? {};
    const inTable =
      document?.languageId === 'markdown' &&
      document.lineAt(selection.active.line).text.includes('|') &&
      findTable(linesOf(document), selection.active.line) !== null;
    if (inTable !== known) {
      known = inTable;
      vscode.commands.executeCommand('setContext', IN_TABLE, inTable);
    }
  };
  update(vscode.window.activeTextEditor);
  const register = vscode.commands.registerTextEditorCommand;
  return [
    vscode.window.onDidChangeTextEditorSelection(e => update(e.textEditor)),
    vscode.window.onDidChangeActiveTextEditor(update),
    register('logseq.table.format', e => void formatTableAtCursor(e)),
    register('logseq.table.next-cell', e => void moveCell(e, 1)),
    register('logseq.table.previous-cell', e => void moveCell(e, -1)),
    register('logseq.table.insert', e => void insertTable(e)),
    register('logseq.table.add-column', e => void addColumn(e)),
  ];
}
