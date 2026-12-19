import * as vscode from 'vscode';
import {
  PlanningDate,
  PlanningKind,
  formatPlanningDate,
  parsePlanningInput,
  setPlanning,
} from '@foam/core';
import { applyOutlineEdit } from './outliner-keys';

/** Sets, or with `date` null removes, a date of the block at the cursor */
export async function setPlanningAt(
  editor: vscode.TextEditor,
  kind: PlanningKind,
  date: PlanningDate | null
) {
  const { line, character } = editor.selection.active;
  const lines = editor.document.getText().split(/\r?\n/);
  const edit = setPlanning(lines, { line, character }, kind, date);
  if (edit) {
    await applyOutlineEdit(editor, edit);
  }
}

async function pickDate(
  kind: PlanningKind
): Promise<PlanningDate | null | undefined> {
  const today = new Date();
  const item = (label: string, typed: string) => {
    const date = parsePlanningInput(typed, today);
    return { label, description: formatPlanningDate(date), date };
  };
  const other = { label: 'Other date…', date: undefined };
  const remove = { label: 'Remove', date: null };
  const picked = await vscode.window.showQuickPick(
    [
      item('Today', 'today'),
      item('Tomorrow', 'tomorrow'),
      item('Next Monday', 'mon'),
      item('In a week', '+1w'),
      other,
      remove,
    ],
    { placeHolder: kind === 'SCHEDULED' ? 'Schedule for' : 'Deadline' }
  );
  if (picked !== other) {
    return picked?.date;
  }
  const typed = await vscode.window.showInputBox({
    prompt:
      'A date such as 2026-12-24, 24.12., +3d, fri, with an optional time',
    validateInput: text =>
      parsePlanningInput(text, today) ? null : 'Not a date Loam Next knows',
  });
  return typed === undefined ? undefined : parsePlanningInput(typed, today);
}

export const registerPlanning = (): vscode.Disposable[] =>
  (['SCHEDULED', 'DEADLINE'] as const).map(kind =>
    vscode.commands.registerTextEditorCommand(
      kind === 'SCHEDULED' ? 'logseq.schedule' : 'logseq.deadline',
      async editor => {
        const date = await pickDate(kind);
        if (date !== undefined) {
          await setPlanningAt(editor, kind, date);
        }
      }
    )
  );
