import * as vscode from 'vscode';
import { Foam } from '@foam/core';
import { FoamGraph } from '@foam/core';
import { URI } from '@foam/core';
import { FoamWorkspace } from '@foam/core';
import { fromVsCodeUri, toVsCodeUri } from '../../utils/vsc-utils';
import { getNoteTooltip, getFoamDocSelectors } from '../../services/editor';
import { getContentCacheFor } from '../../services/content-cache';
import { completionAt, withFoldedForm } from '@foam/core';

export const aliasCommitCharacters = ['#'];
export const linkCommitCharacters = ['#', '|'];
export const sectionCommitCharacters = ['|'];

const COMPLETION_CURSOR_MOVE = {
  command: 'foam-vscode.completion-move-cursor',
  title: 'Foam: Move cursor after completion',
};

// The command for a completion that inserts `text` at `start`
const completionCursorMove = (
  start: vscode.Position,
  text: string
): vscode.Command => ({
  ...COMPLETION_CURSOR_MOVE,
  arguments: [start.translate(0, text.length)],
});

export default async function activate(
  context: vscode.ExtensionContext,
  foamPromise: Promise<Foam>
) {
  const foam = await foamPromise;
  context.subscriptions.push(
    vscode.languages.registerCompletionItemProvider(
      getFoamDocSelectors(),
      new WikilinkCompletionProvider(foam.workspace, foam.graph),
      '['
    ),
    vscode.languages.registerCompletionItemProvider(
      getFoamDocSelectors(),
      new SectionCompletionProvider(foam.workspace),
      '#',
      '^'
    ),

    /**
     * always jump to the closing bracket, but jump back the cursor when commit
     * by alias divider `|` and section divider `#`
     * See https://github.com/foambubble/foam/issues/962,
     */
    vscode.commands.registerCommand(
      COMPLETION_CURSOR_MOVE.command,
      async (insertEnd: vscode.Position) => {
        const activeEditor = vscode.window.activeTextEditor;
        // Without a text editor there is no cursor to move
        if (!activeEditor) {
          return;
        }
        await vscode.commands.executeCommand('cursorMove', {
          to: 'right',
          by: 'character',
          value: 2,
        });
        // The editor types a commit character before it handles this move,
        // so the document holds it now, even when it reached Foam after this
        // command started
        const next = activeEditor.document.getText(
          new vscode.Range(insertEnd, insertEnd.translate(0, 1))
        );
        if (linkCommitCharacters.includes(next)) {
          await vscode.commands.executeCommand('cursorMove', {
            to: 'left',
            by: 'character',
            value: 2,
          });
        }
      }
    )
  );
}

export class SectionCompletionProvider
  implements vscode.CompletionItemProvider<vscode.CompletionItem>
{
  constructor(private ws: FoamWorkspace) {}

  provideCompletionItems(
    document: vscode.TextDocument,
    position: vscode.Position
  ): vscode.ProviderResult<vscode.CompletionList<vscode.CompletionItem>> {
    const context = completionAt(
      document.getText(),
      document.offsetAt(position)
    );
    if (context?.kind !== 'section' && context?.kind !== 'block') {
      return null;
    }

    const resource = this.ws.find(
      context.target === '' ? fromVsCodeUri(document.uri) : context.target
    );
    // From after the `#` that follows `[[` and the target
    const replacementRange = new vscode.Range(
      document.positionAt(context.start + 2 + context.target.length + 1),
      position
    );
    if (resource) {
      if (context.kind === 'block') {
        // Block anchor completions
        const items = resource.blocks.map(b => {
          const label = `^${b.id}`;
          const item = new ResourceCompletionItem(
            label,
            vscode.CompletionItemKind.Text,
            resource.uri.with({ fragment: `^${b.id}` })
          );
          item.detail = b.type;
          item.sortText = String(b.range.start.line).padStart(5, '0');
          item.range = replacementRange;
          item.commitCharacters = sectionCommitCharacters;
          item.command = completionCursorMove(replacementRange.start, label);
          return item;
        });
        return new vscode.CompletionList(items);
      }
      // Section completions
      const items = resource.sections.map(b => {
        const item = new ResourceCompletionItem(
          b.label,
          vscode.CompletionItemKind.Text,
          resource.uri.with({ fragment: b.label })
        );
        item.sortText = String(b.range.start.line).padStart(5, '0');
        const filterText = withFoldedForm(b.label);
        if (filterText !== b.label) {
          item.filterText = filterText;
        }
        item.range = replacementRange;
        item.commitCharacters = sectionCommitCharacters;
        item.command = completionCursorMove(replacementRange.start, b.label);
        return item;
      });
      return new vscode.CompletionList(items);
    }
  }

  resolveCompletionItem(
    item: ResourceCompletionItem | vscode.CompletionItem
  ): vscode.ProviderResult<vscode.CompletionItem> {
    if (item instanceof ResourceCompletionItem) {
      return getContentCacheFor(this.ws)
        .readAsMarkdown(item.resourceUri)
        .then(text => {
          item.documentation = getNoteTooltip(text);
          return item;
        });
    }
    return item;
  }
}

export class WikilinkCompletionProvider
  implements vscode.CompletionItemProvider<vscode.CompletionItem>
{
  constructor(private ws: FoamWorkspace, private graph: FoamGraph) {}

  provideCompletionItems(
    document: vscode.TextDocument,
    position: vscode.Position
  ): vscode.ProviderResult<vscode.CompletionList<vscode.CompletionItem>> {
    const context = completionAt(
      document.getText(),
      document.offsetAt(position)
    );
    if (context?.kind !== 'link') {
      return null;
    }

    // Use safe range that VS Code accepts - replace content inside brackets only
    const replacementRange = new vscode.Range(
      document.positionAt(context.start + 2),
      position
    );

    const resources = this.ws.list().map(resource => {
      const resourceIsDocument =
        ['attachment', 'image'].indexOf(resource.type) === -1;

      // In a graph `[[A/B]]` is a page name, never a folder, so a link is
      // always the page's own identifier
      const identifier = this.ws.getIdentifier(resource.uri);
      const label = resourceIsDocument ? resource.title : identifier;

      const item = new ResourceCompletionItem(
        label,
        vscode.CompletionItemKind.File,
        resource.uri
      );

      item.detail = vscode.workspace.asRelativePath(toVsCodeUri(resource.uri));
      item.sortText = resourceIsDocument
        ? `0-${item.label}`
        : `1-${item.label}`;
      // VS Code's filter ignores case but not accents, so the label is
      // followed by its form without accents. That form comes second, as
      // the filter ranks a match lower the further into the text it starts.
      const filterText = withFoldedForm(label);
      if (filterText !== label) {
        item.filterText = filterText;
      }

      const insertText = identifier;
      item.insertText = insertText;
      item.commitCharacters = linkCommitCharacters;
      item.range = replacementRange;
      item.command = completionCursorMove(replacementRange.start, insertText);
      return item;
    });
    const aliases = this.ws.list().flatMap(resource =>
      resource.aliases.map(a => {
        const item = new ResourceCompletionItem(
          a.title,
          vscode.CompletionItemKind.Reference,
          resource.uri
        );

        // Logseq links to an alias by the alias alone
        const insertText = a.title;
        item.insertText = insertText;
        const filterText = withFoldedForm(a.title);
        if (filterText !== a.title) {
          item.filterText = filterText;
        }
        item.commitCharacters = aliasCommitCharacters;
        item.range = replacementRange;
        item.command = completionCursorMove(replacementRange.start, insertText);

        item.detail = `Alias of ${vscode.workspace.asRelativePath(
          toVsCodeUri(resource.uri)
        )}`;
        return item;
      })
    );
    const placeholders = Array.from(this.graph.placeholders.values()).map(
      uri => {
        const item = new vscode.CompletionItem(
          uri.path,
          vscode.CompletionItemKind.Interface
        );
        item.insertText = uri.path;
        const filterText = withFoldedForm(uri.path);
        if (filterText !== uri.path) {
          item.filterText = filterText;
        }
        item.command = completionCursorMove(replacementRange.start, uri.path);
        item.range = replacementRange;
        return item;
      }
    );

    return new vscode.CompletionList([
      ...resources,
      ...aliases,
      ...placeholders,
    ]);
  }

  resolveCompletionItem(
    item: ResourceCompletionItem | vscode.CompletionItem
  ): vscode.ProviderResult<vscode.CompletionItem> {
    if (item instanceof ResourceCompletionItem) {
      return getContentCacheFor(this.ws)
        .readAsMarkdown(item.resourceUri)
        .then(text => {
          item.documentation = getNoteTooltip(text);
          return item;
        });
    }
    return item;
  }
}

/**
 * A CompletionItem related to a Resource
 */
class ResourceCompletionItem extends vscode.CompletionItem {
  constructor(
    label: string,
    type: vscode.CompletionItemKind,
    public resourceUri: URI
  ) {
    super(label, type);
  }
}
