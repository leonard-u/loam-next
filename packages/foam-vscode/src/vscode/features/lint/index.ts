import { ExtensionContext } from 'vscode';
import { Foam } from '@foam/core';
import wikilinkDiagnostics from './wikilink-diagnostics';

export default async function activate(
  context: ExtensionContext,
  foamPromise: Promise<Foam>
) {
  await wikilinkDiagnostics(context, foamPromise);
}
