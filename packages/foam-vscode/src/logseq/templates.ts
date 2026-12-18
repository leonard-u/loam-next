import * as vscode from 'vscode';
import {
  Foam,
  LogseqBlock,
  LogseqGraph,
  blockAt,
  expandDynamicVariables,
  pageKey,
  parseBlocks,
  templateLines,
} from '@foam/core';
import { fromVsCodeUri } from '../vscode/utils/vsc-utils';
import { BlockIndex, IndexedPage } from './block-index';

export interface FoundTemplate {
  name: string;
  page: IndexedPage;
  block: LogseqBlock;
}

export async function listTemplates(
  index: BlockIndex
): Promise<FoundTemplate[]> {
  const found: FoundTemplate[] = [];
  for (const page of await index.getPages()) {
    for (const block of page.blocks) {
      const name = block.properties['template'];
      if (name) {
        found.push({ name, page, block });
      }
    }
  }
  return found.sort((a, b) => a.name.localeCompare(b.name));
}

/** The lines of a template, filled in for `currentPage` */
export async function renderTemplate(
  foam: Foam,
  graph: LogseqGraph,
  template: FoundTemplate,
  indent: string,
  currentPage: string,
  now = new Date()
): Promise<string[]> {
  const source = await foam.services.dataStore.read(template.page.uri);
  // Read again, as the file may have changed since it was indexed
  const block =
    parseBlocks(source ?? '').find(
      b => b.properties['template'] === template.name
    ) ?? template.block;
  return templateLines(source ?? '', block, indent).map(line =>
    expandDynamicVariables(line, {
      now,
      currentPage,
      journalTitle: date => graph.journalTitle(date),
    })
  );
}

/** What a new journal starts with: the journal template, if one is set */
export async function journalText(
  foam: Foam,
  graph: LogseqGraph,
  index: BlockIndex,
  date: Date
): Promise<string | undefined> {
  const name = graph.config.journalTemplate;
  if (!name) {
    return undefined;
  }
  const template = (await listTemplates(index)).find(
    t => pageKey(t.name) === pageKey(name)
  );
  if (!template) {
    vscode.window.showWarningMessage(
      `Logseq: The journal template "${name}" was not found.`
    );
    return undefined;
  }
  const lines = await renderTemplate(
    foam,
    graph,
    template,
    '',
    graph.journalTitle(date)
  );
  return lines.length ? lines.join('\n') : undefined;
}

/** Puts a template in an empty block, or below the block at the cursor */
export async function insertTemplate(
  editor: vscode.TextEditor,
  foam: Foam,
  graph: LogseqGraph,
  template: FoundTemplate
) {
  const { document } = editor;
  const line = editor.selection.active.line;
  const text = document.lineAt(line).text;
  const empty = /^([\t ]*)-?\s*$/.exec(text);
  const block = blockAt(parseBlocks(document.getText()), line);
  const indent = empty
    ? empty[1]
    : block
    ? /^[\t ]*/.exec(document.lineAt(block.line).text)[0]
    : '';
  const uri = fromVsCodeUri(document.uri);
  const resource = foam.workspace.find(uri);
  const page = resource ? graph.pageName(resource) : graph.pageNameFromUri(uri);
  const lines = await renderTemplate(foam, graph, template, indent, page);
  if (!lines.length) {
    vscode.window.showInformationMessage(
      `Logseq: The template "${template.name}" is empty.`
    );
    return;
  }
  const eol = document.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n';
  const after = empty || !block ? line : block.treeEndLine;
  await editor.edit(edit => {
    if (empty) {
      edit.replace(document.lineAt(line).range, lines.join(eol));
    } else {
      edit.insert(document.lineAt(after).range.end, eol + lines.join(eol));
    }
  });
  const last = (empty ? line : after + 1) + lines.length - 1;
  const end = document.lineAt(last).range.end;
  editor.selection = new vscode.Selection(end, end);
}

export function registerTemplates(
  foam: Foam,
  graph: LogseqGraph,
  index: BlockIndex
): vscode.Disposable[] {
  return [
    vscode.commands.registerTextEditorCommand(
      'logseq.insert-template',
      async editor => {
        const templates = await listTemplates(index);
        if (!templates.length) {
          vscode.window.showInformationMessage(
            'Logseq: No templates. Mark a block with template:: <name> to make one.'
          );
          return;
        }
        const picked = await vscode.window.showQuickPick(
          templates.map(t => ({
            label: t.name,
            description: t.page.name,
            template: t,
          })),
          { placeHolder: 'Insert template' }
        );
        if (picked) {
          await insertTemplate(editor, foam, graph, picked.template);
        }
      }
    ),
  ];
}
