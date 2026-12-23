import { ExtensionContext } from 'vscode';
import { Foam } from '@lovs/core';
import tagCompletionProvider from './tag-completion';
import tagsExplorer from './tags-explorer';
import searchTagCommand from './search-tag';
import renameTagCommand from './rename-tag';

export default async function activate(
  context: ExtensionContext,
  foamPromise: Promise<Foam>
) {
  await tagCompletionProvider(context, foamPromise);
  // A tag is a link, renamed with its page by the page rename provider
  await tagsExplorer(context, foamPromise);
  await searchTagCommand(context, foamPromise);
  await renameTagCommand(context, foamPromise);
}
