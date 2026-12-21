import { commands, ExtensionContext, window } from 'vscode';
import { Location, MarkdownLink, ResourceLink } from '@foam/core';
import { fileExists } from '../../services/editor';
import { CommandDescriptor } from '../../utils/commands';
import { requireLogseqGraph } from '../../../logseq/active-graph';
import { openOrCreatePage } from '../../../logseq/journal';

export default async function activate(context: ExtensionContext) {
  context.subscriptions.push(
    commands.registerCommand(CREATE_NOTE_COMMAND.command, args =>
      createNote(args)
    )
  );
}

interface CreateNoteArgs {
  /** The link to a missing page that the page is created for */
  sourceLink?: Location<ResourceLink>;
  /** The name of the page to create */
  title?: string;
}

/** The name of the page that `link` points to, as the link writes it */
export function pageName({ data }: Location<ResourceLink>): string {
  return data.isTag
    ? MarkdownLink.analyzeLink(data).target
    : data.rawText.replace(/^!?\[\[|\]\]$/g, '');
}

/**
 * Opens the page for the source link, the title or a name the user types,
 * creating it first when its file does not exist.
 */
export async function createNote(args: CreateNoteArgs = {}) {
  const graph = requireLogseqGraph();
  const name = args.sourceLink
    ? pageName(args.sourceLink)
    : args.title ??
      (await window.showInputBox({
        prompt: 'Name of the new page',
        placeHolder: 'e.g. Garden/Tomatoes',
      }));
  if (!name?.trim()) {
    return;
  }
  const uri = graph.uriForNewPage(name);
  const didCreateFile = !(await fileExists(uri));
  await openOrCreatePage(uri);
  return { didCreateFile, uri };
}

export const CREATE_NOTE_COMMAND = {
  command: 'foam-vscode.create-note',

  /** The command that creates the page a link to a missing page points to */
  forPlaceholder: (
    sourceLink: Location<ResourceLink>
  ): CommandDescriptor<CreateNoteArgs> => ({
    name: CREATE_NOTE_COMMAND.command,
    params: { sourceLink },
  }),
};
