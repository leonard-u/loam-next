import { ExtensionContext } from 'vscode';
import { Foam } from '@foam/core';
import tagCompletionProvider from './tag-completion';
import tagRenameProvider from './tag-rename-provider';
import tagsExplorer from './tags-explorer';
import searchTagCommand from './search-tag';
import renameTagCommand from './rename-tag';
import { getLogseqGraph } from '../../../logseq/active-graph';

export default async function activate(
  context: ExtensionContext,
  foamPromise: Promise<Foam>
) {
  await tagCompletionProvider(context, foamPromise);
  // In a Logseq graph a tag is a link, renamed together with its page
  await foamPromise;
  if (!getLogseqGraph()) {
    await tagRenameProvider(context, foamPromise);
  }
  await tagsExplorer(context, foamPromise);
  await searchTagCommand(context, foamPromise);
  await renameTagCommand(context, foamPromise);
}
