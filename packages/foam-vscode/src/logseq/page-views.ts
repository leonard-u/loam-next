import * as vscode from 'vscode';
import {
  Foam,
  LogseqBlock,
  LogseqGraph,
  Resource,
  URI,
  pageKey,
} from '@foam/core';
import { fromVsCodeUri, toVsCodeUri } from '../vscode/utils/vsc-utils';
import { BlockIndex, IndexedPage, blockLabel } from './block-index';

export type PageSort = 'name' | 'modified' | 'references';

export interface PageEntry {
  name: string;
  uri: URI;
  references: number;
  modified?: number;
  isJournal: boolean;
}

/** How long ago, in the words Logseq uses */
export function ago(time: number, now = Date.now()): string {
  const minutes = Math.round((now - time) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  const months = Math.round(days / 30);
  return months < 12 ? `${months} mo ago` : `${Math.round(months / 12)} y ago`;
}

export function sortPages(
  pages: PageEntry[],
  sort: PageSort,
  options: { orphansOnly?: boolean; journals?: boolean } = {}
): PageEntry[] {
  return pages
    .filter(p => options.journals || !p.isJournal)
    .filter(p => !options.orphansOnly || p.references === 0)
    .sort(
      (a, b) =>
        (sort === 'modified'
          ? (b.modified ?? 0) - (a.modified ?? 0)
          : sort === 'references'
          ? b.references - a.references
          : 0) || a.name.localeCompare(b.name)
    );
}

/** Logseq's All pages: every page, with references and last change */
export class AllPagesProvider implements vscode.TreeDataProvider<PageEntry> {
  private emitter = new vscode.EventEmitter<void>();
  onDidChangeTreeData = this.emitter.event;
  private times = new Map<string, number>();
  sort: PageSort;
  orphansOnly = false;
  journals = false;
  count = 0;

  constructor(
    private foam: Foam,
    private graph: LogseqGraph,
    private state: vscode.Memento
  ) {
    this.sort = state.get<PageSort>('logseq.pages.sort') ?? 'name';
  }

  refresh(changed?: URI) {
    if (changed) {
      this.times.delete(changed.path);
    }
    this.emitter.fire();
  }

  setSort(sort: PageSort) {
    this.sort = sort;
    void this.state.update('logseq.pages.sort', sort);
    this.refresh();
  }

  entries(): PageEntry[] {
    return this.foam.workspace
      .list()
      .filter(r => r.type === 'note')
      .map(r => ({
        name: this.graph.pageName(r),
        uri: r.uri,
        references: this.foam.graph
          .getBacklinks(r.uri)
          .filter(c => !c.source.isEqual(r.uri)).length,
        modified: this.times.get(r.uri.path),
        isJournal: this.graph.journalDate(r.uri) !== null,
      }));
  }

  async getChildren(entry?: PageEntry): Promise<PageEntry[]> {
    if (entry) {
      return [];
    }
    const entries = this.entries();
    await Promise.all(
      entries
        .filter(e => e.modified === undefined)
        .map(async e => {
          try {
            const stat = await vscode.workspace.fs.stat(toVsCodeUri(e.uri));
            e.modified = stat.mtime;
            this.times.set(e.uri.path, stat.mtime);
          } catch {
            // Gone already; it drops out with the next refresh
          }
        })
    );
    const shown = sortPages(entries, this.sort, {
      orphansOnly: this.orphansOnly,
      journals: this.journals,
    });
    this.count = shown.length;
    return shown;
  }

  getTreeItem(entry: PageEntry): vscode.TreeItem {
    const item = new vscode.TreeItem(entry.name);
    item.id = entry.uri.path;
    item.contextValue = entry.isJournal ? 'journal' : 'page';
    item.iconPath = new vscode.ThemeIcon(entry.isJournal ? 'calendar' : 'file');
    item.description = [
      `${entry.references} ${entry.references === 1 ? 'ref' : 'refs'}`,
      entry.modified && ago(entry.modified),
    ]
      .filter(Boolean)
      .join(' · ');
    item.command = {
      command: 'vscode.open',
      title: 'Open',
      arguments: [toVsCodeUri(entry.uri)],
    };
    return item;
  }
}

export type RefNode =
  | { kind: 'page'; page: IndexedPage; blocks: LogseqBlock[] }
  | { kind: 'block'; page: IndexedPage; block: LogseqBlock; context: boolean };

/**
 * The blocks that refer to a page, by the page they are on, latest journals
 * first. Each comes with its parents as context and its children below it.
 */
export function linkedReferences(
  pages: IndexedPage[],
  target: IndexedPage,
  canonical: (key: string) => string
): Array<Extract<RefNode, { kind: 'page' }>> {
  const key = canonical(pageKey(target.name));
  // Blocks of the page that others refer to with `((id))`
  const ids = new Set(
    target.blocks.map(b => b.properties.id?.toLowerCase()).filter(Boolean)
  );
  const groups: Array<Extract<RefNode, { kind: 'page' }>> = [];
  for (const page of pages) {
    if (page.uri.isEqual(target.uri)) {
      continue;
    }
    const blocks = page.blocks.filter(
      b =>
        [...b.refs].some(r => canonical(r) === key) ||
        [...b.blockRefs].some(id => ids.has(id))
    );
    // A block below one that refers already comes along with it
    const top = blocks.filter(b => {
      for (let p = b.parent; p; p = p.parent) {
        if (blocks.includes(p)) return false;
      }
      return true;
    });
    if (top.length) {
      groups.push({ kind: 'page', page, blocks: top });
    }
  }
  return groups.sort(
    (a, b) =>
      (b.page.journalDate?.getTime() ?? 0) -
        (a.page.journalDate?.getTime() ?? 0) ||
      a.page.name.localeCompare(b.page.name)
  );
}

const breadcrumb = (block: LogseqBlock) => {
  const parts: string[] = [];
  for (let p = block.parent; p; p = p.parent) {
    const text = blockLabel(p);
    if (text) parts.unshift(text.length > 30 ? text.slice(0, 29) + '…' : text);
  }
  return parts.join(' › ');
};

/** Linked references of the page in the editor */
export class ReferencesProvider implements vscode.TreeDataProvider<RefNode> {
  private emitter = new vscode.EventEmitter<void>();
  onDidChangeTreeData = this.emitter.event;
  current: URI | undefined;
  total = 0;

  constructor(
    private index: BlockIndex,
    private foam: Foam,
    private graph: LogseqGraph
  ) {}

  show(uri: URI | undefined) {
    this.current = uri;
    this.emitter.fire();
  }

  async getChildren(node?: RefNode): Promise<RefNode[]> {
    if (node?.kind === 'page') {
      return node.blocks.map(block => ({
        kind: 'block' as const,
        page: node.page,
        block,
        context: true,
      }));
    }
    if (node) {
      return node.page.blocks
        .filter(b => b.parent === node.block)
        .map(block => ({
          kind: 'block' as const,
          page: node.page,
          block,
          context: false,
        }));
    }
    const resource: Resource | null =
      this.current && this.foam.workspace.find(this.current);
    if (!resource || resource.type !== 'note') {
      this.total = 0;
      return [];
    }
    const pages = await this.index.getPages();
    const target = pages.find(p => p.uri.isEqual(resource.uri));
    if (!target) {
      return [];
    }
    const groups = linkedReferences(
      pages,
      target,
      this.index.queryContext().canonical
    );
    this.total = groups.reduce((n, g) => n + g.blocks.length, 0);
    return groups;
  }

  getTreeItem(node: RefNode): vscode.TreeItem {
    if (node.kind === 'page') {
      const item = new vscode.TreeItem(
        node.page.name,
        vscode.TreeItemCollapsibleState.Expanded
      );
      item.iconPath = new vscode.ThemeIcon(
        node.page.journalDate ? 'calendar' : 'file'
      );
      item.description = String(node.blocks.length);
      return item;
    }
    const { block, page } = node;
    const label = block.isPageProperties
      ? 'Page properties'
      : blockLabel(block) || '(empty)';
    const item = new vscode.TreeItem(
      label.replace(/\n/g, ' '),
      block.hasChildren
        ? node.context
          ? vscode.TreeItemCollapsibleState.Expanded
          : vscode.TreeItemCollapsibleState.Collapsed
        : vscode.TreeItemCollapsibleState.None
    );
    item.description = node.context
      ? breadcrumb(block) || undefined
      : undefined;
    item.tooltip = [breadcrumb(block), block.content]
      .filter(Boolean)
      .join('\n› ');
    item.command = {
      command: 'vscode.open',
      title: 'Open',
      arguments: [
        toVsCodeUri(page.uri),
        { selection: new vscode.Range(block.line, 0, block.line, 0) },
      ],
    };
    return item;
  }
}

export function registerPageViews(
  foam: Foam,
  graph: LogseqGraph,
  index: BlockIndex,
  state: vscode.Memento
): vscode.Disposable[] {
  const pages = new AllPagesProvider(foam, graph, state);
  const pagesView = vscode.window.createTreeView('logseq.pages', {
    treeDataProvider: pages,
  });
  const refs = new ReferencesProvider(index, foam, graph);
  const refsView = vscode.window.createTreeView('logseq.references', {
    treeDataProvider: refs,
  });
  const describe = () => {
    const filters = [
      pages.orphansOnly && 'orphans',
      pages.journals && 'with journals',
    ].filter(Boolean);
    pagesView.description = `by ${pages.sort}${
      filters.length ? ' · ' + filters.join(', ') : ''
    }`;
  };
  describe();
  const follow = (editor: vscode.TextEditor | undefined) => {
    const uri = editor && fromVsCodeUri(editor.document.uri);
    const page = uri && foam.workspace.find(uri);
    if (page?.type === 'note') {
      refs.show(page.uri);
      refsView.description = graph.pageName(page);
    }
  };
  follow(vscode.window.activeTextEditor);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const later = (uri?: URI) => {
    pages.refresh(uri);
    clearTimeout(timer);
    timer = setTimeout(() => refs.show(refs.current), 400);
  };
  return [
    pagesView,
    refsView,
    { dispose: () => clearTimeout(timer) },
    vscode.window.onDidChangeActiveTextEditor(follow),
    foam.workspace.onDidAdd(r => later(r.uri)),
    foam.workspace.onDidDelete(r => later(r.uri)),
    foam.workspace.onDidUpdate(e => later(e.new.uri)),
    vscode.commands.registerCommand('logseq.pages.sort', async () => {
      const picked = await vscode.window.showQuickPick(
        [
          { label: 'Name', sort: 'name' as const },
          { label: 'Last changed', sort: 'modified' as const },
          { label: 'Most references', sort: 'references' as const },
        ],
        { placeHolder: 'Sort pages by' }
      );
      if (picked) {
        pages.setSort(picked.sort);
        describe();
      }
    }),
    vscode.commands.registerCommand('logseq.pages.toggle-orphans', () => {
      pages.orphansOnly = !pages.orphansOnly;
      describe();
      pages.refresh();
    }),
    vscode.commands.registerCommand('logseq.pages.toggle-journals', () => {
      pages.journals = !pages.journals;
      describe();
      pages.refresh();
    }),
  ];
}
