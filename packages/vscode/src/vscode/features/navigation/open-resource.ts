import * as vscode from 'vscode';
import { URI } from '@lovs/core';
import { toVsCodeUri } from '../../utils/vsc-utils';
import { Foam } from '@lovs/core';
import { CommandDescriptor } from '../../utils/commands';
import { FoamWorkspace } from '@lovs/core';
import { isNone } from '@lovs/core';

export default async function activate(
  context: vscode.ExtensionContext,
  foamPromise: Promise<Foam>
) {
  const foam = await foamPromise;
  context.subscriptions.push(
    vscode.commands.registerCommand(OPEN_COMMAND.command, args => {
      return openResource(foam.workspace, args);
    })
  );
}

export interface OpenResourceArgs {
  /** The URI of the resource to open. */
  uri?: URI | string | vscode.Uri;
}

export const OPEN_COMMAND = {
  command: 'lovs.open-resource',
  title: 'Open Resource',

  forURI: (uri: URI): CommandDescriptor<OpenResourceArgs> => {
    return {
      name: OPEN_COMMAND.command,
      params: {
        uri: uri,
      },
    };
  },
};

async function openResource(workspace: FoamWorkspace, args?: OpenResourceArgs) {
  args = args ?? {};

  let item: { uri: URI } | null = null;

  if (args.uri) {
    const path = typeof args.uri === 'string' ? args.uri : args.uri.path;
    item = workspace.find(path);
  }

  if (isNone(item)) {
    vscode.window.showInformationMessage(
      'Lovs: No page matches the given URI.'
    );
    return;
  }

  const targetUri =
    item.uri.path === vscode.window.activeTextEditor?.document.uri.path
      ? vscode.window.activeTextEditor?.document.uri
      : toVsCodeUri(item.uri.asPlain());
  return vscode.commands.executeCommand('vscode.open', targetUri);
}
