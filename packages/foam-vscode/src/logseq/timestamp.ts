import * as vscode from 'vscode';
import { formatTimestamp } from '@foam/core';

/** Writes the time at the cursor, or over what is selected */
export async function insertTimestamp(
  editor: vscode.TextEditor,
  now = new Date()
) {
  const format =
    vscode.workspace
      .getConfiguration('logseq')
      .get<string>('timestamp.format') || '**HH:mm**';
  const { start, end } = editor.selection;
  const before = editor.document
    .lineAt(start.line)
    .text.slice(0, start.character);
  const after = editor.document.lineAt(end.line).text.slice(end.character);
  // A bullet needs a space behind it, and so does the time to type on
  const text =
    (/^\s*-$/.test(before) ? ' ' : '') +
    formatTimestamp(now, format) +
    (/^\s/.test(after) ? '' : ' ');
  // Inserted as a snippet, which leaves the cursor behind the text
  await editor.insertSnippet(new vscode.SnippetString().appendText(text));
}

export const registerTimestamp = (): vscode.Disposable[] => [
  vscode.commands.registerTextEditorCommand(
    'logseq.insert-timestamp',
    editor => void insertTimestamp(editor)
  ),
];
