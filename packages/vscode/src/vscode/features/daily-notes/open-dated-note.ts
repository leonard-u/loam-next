import { ExtensionContext, commands } from 'vscode';
import { Foam } from '@lovs/core';
import { getFoamVsCodeConfig } from '../../../vscode/config';
import {
  createDailyNoteIfNotExists,
  openDailyNoteFor,
} from './daily-note-service';

export default async function activate(
  context: ExtensionContext,
  foamPromise: Promise<Foam>
) {
  context.subscriptions.push(
    commands.registerCommand('lovs.open-dated-note', async date => {
      switch (getFoamVsCodeConfig('dateSnippets.afterCompletion')) {
        case 'navigateToNote':
          return openDailyNoteFor(date);
        case 'createNote':
          return createDailyNoteIfNotExists(date);
      }
    })
  );
}
