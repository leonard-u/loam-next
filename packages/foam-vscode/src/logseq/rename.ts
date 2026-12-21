import * as vscode from 'vscode';
import {
  Foam,
  LogseqGraph,
  MarkdownLink,
  Resource,
  TextEdit,
  TITLE_PROPERTY,
  URI,
  pageKey,
  pageNameToFileName,
  parsePageProperties,
  splitPropertyValue,
} from '@foam/core';
import {
  fromVsCodeUri,
  toVsCodeRange,
  toVsCodeUri,
} from '../vscode/utils/vsc-utils';

export interface PageMove {
  from: string;
  to: string;
  uri: URI;
  newUri: URI;
}

export interface RenamePlan {
  /** What happens to the page itself */
  kind: 'move' | 'title' | 'merge' | 'none';
  oldName: string;
  newName: string;
  page?: Resource;
  /** The page it is merged into */
  target?: Resource;
  /** Pages below it in the namespace, which move along */
  children: PageMove[];
}

const isNote = (r: Resource) => r.type === 'note';

/**
 * Works out what renaming `oldName` to `newName` means: moving the file,
 * changing its `title::`, or merging it into the page that has the name
 * already. Pages in its namespace move along. Throws when it cannot be done.
 */
export function planRename(
  foam: Foam,
  graph: LogseqGraph,
  oldName: string,
  newName: string
): RenamePlan {
  const name = newName.trim().replace(/^\/+|\/+$/g, '');
  if (!name) {
    throw new Error('A page needs a name.');
  }
  const page = graph.findPage(foam.workspace, oldName) ?? undefined;
  // By an alias, the page goes by its own name
  const old = page ? graph.pageName(page) : oldName.trim();
  if (page && graph.journalDate(page.uri)) {
    throw new Error('Journals are named by their date and cannot be renamed.');
  }
  if (graph.journalDate(graph.uriForNewPage(name))) {
    throw new Error(`"${name}" is a journal date.`);
  }
  const existing = graph.findPage(foam.workspace, name) ?? undefined;
  if (existing && pageKey(name).startsWith(pageKey(old) + '/')) {
    throw new Error(
      `"${name}" is below "${old}" already and cannot take it in.`
    );
  }
  const target =
    existing && !existing.uri.isEqual(page?.uri) ? existing : undefined;

  const prefix = pageKey(old) + '/';
  const children: PageMove[] = foam.workspace
    .list()
    .filter(r => isNote(r) && pageKey(graph.pageName(r)).startsWith(prefix))
    .filter(r => !r.properties[TITLE_PROPERTY])
    .map(r => {
      const from = graph.pageName(r);
      const to = name + from.slice(old.length);
      return {
        from,
        to,
        uri: r.uri,
        newUri: r.uri.getDirectory().joinPath(pageNameToFileName(to) + '.md'),
      };
    })
    .sort((a, b) => a.from.localeCompare(b.from));
  const taken = children.filter(c => {
    const other = graph.findPage(foam.workspace, c.to);
    return other && !other.uri.isEqual(c.uri);
  });
  if (taken.length) {
    throw new Error(
      `These pages exist already: ${taken
        .map(c => c.to)
        .join(', ')}. Merge or rename them first.`
    );
  }
  if (!page && !children.length) {
    throw new Error(`There is no page "${oldName}".`);
  }
  const kind: RenamePlan['kind'] = !page
    ? 'none'
    : target
    ? 'merge'
    : page.properties[TITLE_PROPERTY]
    ? 'title'
    : 'move';
  return { kind, oldName: old, newName: name, page, target, children };
}

/** Edits that point the links naming `page` at `newName` instead */
export function linkEdits(
  foam: Foam,
  graph: LogseqGraph,
  page: Resource,
  newName: string
): Array<{ uri: URI; edit: TextEdit }> {
  const key = pageKey(graph.pageName(page));
  const edits: Array<{ uri: URI; edit: TextEdit }> = [];
  for (const { source, link } of foam.graph.getBacklinks(page.uri)) {
    const { target } = MarkdownLink.analyzeLink(link);
    // A link by an alias keeps working, as the alias goes along
    if (link.type === 'wikilink' && pageKey(target) === key) {
      edits.push({
        uri: source,
        edit: MarkdownLink.createUpdateLinkEdit(link, { target: newName }),
      });
    }
  }
  return edits;
}

/** Adds the values of `key::` to the page properties of `text` */
function addToProperty(text: string, key: string, values: string[]): string {
  if (!values.length) {
    return text;
  }
  const lines = text.split(/\r?\n/);
  const properties = parsePageProperties(text);
  const known = properties.find(p => p.key === key);
  if (known) {
    const have = new Set(splitPropertyValue(known).map(p => pageKey(p.text)));
    const extra = values.filter(v => !have.has(pageKey(v)));
    if (extra.length) {
      lines[known.line] =
        lines[known.line].trimEnd() +
        (known.value ? ', ' : ' ') +
        extra.join(', ');
    }
    return lines.join('\n');
  }
  const line = `${key}:: ${values.join(', ')}`;
  if (properties.length) {
    lines.splice(properties[0].line, 0, line);
    return lines.join('\n');
  }
  return `${line}\n\n${text}`;
}

/** The text of `source` merged into `target`: properties joined, blocks appended */
export function mergeTexts(target: string, source: string): string {
  const properties = parsePageProperties(source);
  const values = (key: string) =>
    properties
      .filter(p => p.key === key)
      .flatMap(p => splitPropertyValue(p).map(v => v.text));
  const lines = source.split(/\r?\n/);
  const body = lines
    .slice(properties.length ? properties[properties.length - 1].line + 1 : 0)
    .join('\n')
    .replace(/^\s*\n/, '')
    .trimEnd();
  // An empty starter block is replaced, not kept
  const empty = /^\s*-?\s*$/.test(target);
  let merged = addToProperty(empty ? '' : target, 'alias', values('alias'));
  merged = addToProperty(merged, 'tags', values('tags'));
  if (!body.trim()) {
    return empty && !merged ? target : merged;
  }
  if (!merged.trim()) {
    return body + '\n';
  }
  return (empty ? merged : merged.trimEnd() + '\n') + body + '\n';
}

async function apply(edit: vscode.WorkspaceEdit) {
  if (!(await vscode.workspace.applyEdit(edit))) {
    throw new Error('VS Code did not apply the changes.');
  }
}

const saveAll = async (uris: Iterable<URI>) => {
  for (const uri of uris) {
    const document = vscode.workspace.textDocuments.find(
      d => d.uri.toString() === toVsCodeUri(uri).toString()
    );
    if (document?.isDirty) {
      await document.save();
    }
  }
};

/**
 * Renames a page as Logseq does. Asks first before merging two pages, and
 * returns `false` when that is declined.
 */
export async function renamePage(
  foam: Foam,
  graph: LogseqGraph,
  oldName: string,
  newName: string
): Promise<boolean> {
  const plan = planRename(foam, graph, oldName, newName);
  const below = plan.children.length
    ? ` and ${plan.children.length} page(s) below it`
    : '';
  if (plan.kind === 'merge') {
    const choice = await vscode.window.showWarningMessage(
      `Merge "${plan.oldName}" into "${graph.pageName(plan.target)}"?`,
      {
        modal: true,
        detail: `Its blocks are added to the end of "${graph.pageName(
          plan.target
        )}", links to it are pointed there, and its file is deleted${
          below ? `. The pages below it are renamed` : ''
        }.`,
      },
      'Merge'
    );
    if (choice !== 'Merge') {
      return false;
    }
  }

  const touched = new Set<URI>();
  if (plan.kind === 'merge' || plan.kind === 'title') {
    const newName =
      plan.kind === 'merge' ? graph.pageName(plan.target) : plan.newName;
    const edits = linkEdits(foam, graph, plan.page, newName);
    const edit = new vscode.WorkspaceEdit();
    if (plan.kind === 'merge') {
      const read = async (uri: URI) =>
        (await foam.services.dataStore.read(uri)) ?? '';
      // Links in the page that goes are fixed before its text moves
      const own = edits.filter(e => e.uri.isEqual(plan.page.uri));
      const source = TextEdit.apply(
        await read(plan.page.uri),
        own.map(e => e.edit)
      );
      const targetText = await read(plan.target.uri);
      const theirs = edits.filter(e => e.uri.isEqual(plan.target.uri));
      const merged = mergeTexts(
        TextEdit.apply(
          targetText,
          theirs.map(e => e.edit)
        ),
        source
      );
      const end = targetText.split(/\r?\n/);
      edit.replace(
        toVsCodeUri(plan.target.uri),
        new vscode.Range(0, 0, end.length - 1, end[end.length - 1].length),
        merged
      );
      for (const e of edits) {
        if (!e.uri.isEqual(plan.page.uri) && !e.uri.isEqual(plan.target.uri)) {
          edit.replace(
            toVsCodeUri(e.uri),
            toVsCodeRange(e.edit.range),
            e.edit.newText
          );
        }
      }
      touched.add(plan.target.uri);
      edits.forEach(e => touched.add(e.uri));
      edit.deleteFile(toVsCodeUri(plan.page.uri), { ignoreIfNotExists: true });
    } else {
      const text = (await foam.services.dataStore.read(plan.page.uri)) ?? '';
      const title = parsePageProperties(text).find(p => p.key === 'title');
      edit.replace(
        toVsCodeUri(plan.page.uri),
        new vscode.Range(
          title.line,
          title.column,
          title.line,
          title.column + title.value.length
        ),
        plan.newName
      );
      for (const e of edits) {
        edit.replace(
          toVsCodeUri(e.uri),
          toVsCodeRange(e.edit.range),
          e.edit.newText
        );
        touched.add(e.uri);
      }
      touched.add(plan.page.uri);
    }
    await apply(edit);
    await saveAll(touched);
    for (const uri of touched) {
      if (!uri.isEqual(plan.page.uri) || plan.kind === 'title') {
        await foam.workspace.fetchAndSet(uri);
      }
    }
  }

  // Moved files: Foam rewrites the links to each, as for any rename
  const moves = new vscode.WorkspaceEdit();
  if (plan.kind === 'move') {
    moves.renameFile(
      toVsCodeUri(plan.page.uri),
      toVsCodeUri(
        plan.page.uri
          .getDirectory()
          .joinPath(pageNameToFileName(plan.newName) + '.md')
      )
    );
  }
  for (const child of plan.children) {
    moves.renameFile(toVsCodeUri(child.uri), toVsCodeUri(child.newUri));
  }
  // `size` counts text edits only, so it cannot tell whether a file moves
  if (plan.kind === 'move' || plan.children.length) {
    await apply(moves);
  }
  return true;
}

export function registerRename(
  foam: Foam,
  graph: LogseqGraph
): vscode.Disposable[] {
  return [
    vscode.commands.registerCommand(
      'logseq.rename-page',
      async (node?: { name?: string }) => {
        let name = node?.name;
        if (!name) {
          const uri = vscode.window.activeTextEditor?.document.uri;
          const page = uri && foam.workspace.find(fromVsCodeUri(uri));
          if (!page || graph.journalDate(page.uri)) {
            vscode.window.showInformationMessage(
              'Logseq: Open a page to rename it. Journals cannot be renamed.'
            );
            return;
          }
          name = graph.pageName(page);
        }
        const newName = await vscode.window.showInputBox({
          title: `Rename "${name}"`,
          value: name,
          valueSelection: [name.lastIndexOf('/') + 1, name.length],
          validateInput: value => {
            try {
              if (pageKey(value) !== pageKey(name)) {
                planRename(foam, graph, name, value);
              }
              return undefined;
            } catch (e) {
              return e.message;
            }
          },
        });
        if (newName === undefined || newName.trim() === name) {
          return;
        }
        try {
          await renamePage(foam, graph, name, newName);
        } catch (e) {
          vscode.window.showErrorMessage(`Logseq: ${e.message}`);
        }
      }
    ),
  ];
}
