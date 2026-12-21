import { ExtensionContext } from 'vscode';
import { Foam } from '@foam/core';
import createNote from './create-note';
import placeholders from './placeholders';
import backlinks from './connections';

export default async function activate(
  context: ExtensionContext,
  foamPromise: Promise<Foam>
): Promise<void> {
  await createNote(context, foamPromise);
  await placeholders(context, foamPromise);
  await backlinks(context, foamPromise);
}
