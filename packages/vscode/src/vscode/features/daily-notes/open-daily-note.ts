import { ExtensionContext, commands, workspace } from 'vscode';
import { openDailyNoteFor } from './daily-note-service';

export default async function activate(context: ExtensionContext) {
  context.subscriptions.push(
    commands.registerCommand('lovs.open-daily-note', async () => {
      return openDailyNoteFor(new Date());
    })
  );

  if (workspace.getConfiguration('lovs').get('journal.openOnStartup', true)) {
    await openDailyNoteFor(new Date());
  }
}
