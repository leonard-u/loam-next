import * as vscode from 'vscode';
import {
  TASK_MARKERS,
  URI,
  foldForMatching,
  fuzzyScore,
  pageKey,
} from '@foam/core';
import { fromVsCodeUri, toVsCodeUri } from '../vscode/utils/vsc-utils';
import { BlockIndex, IndexedPage, blockLabel } from './block-index';

const MAX_PAGES = 20;
const MAX_BLOCKS = 200;
const CLOSED = ['DONE', 'CANCELED', 'CANCELLED'];
/** What is being worked on comes first */
const ORDER = ['DOING', 'NOW', 'IN-PROGRESS', 'STARTED', 'TODO', 'LATER'];

export interface SearchItem extends vscode.QuickPickItem {
  uri?: URI;
  line?: number;
  /** A page to create, by name */
  create?: string;
}

const separator = (label: string): SearchItem => ({
  label,
  kind: vscode.QuickPickItemKind.Separator,
});

/** Latest journals first, then the other pages by name */
const byRelevance = (a: IndexedPage, b: IndexedPage) =>
  (b.journalDate?.getTime() ?? 0) - (a.journalDate?.getTime() ?? 0) ||
  a.name.localeCompare(b.name);

/** Every word typed, folded, as a block's text must hold them */
const wordsOf = (query: string) =>
  foldForMatching(query).split(/\s+/).filter(Boolean);

/** The texts of a block's parents, outermost first, for context */
const breadcrumb = (block: IndexedPage['blocks'][number]) => {
  const parts: string[] = [];
  for (let p = block.parent; p; p = p.parent) {
    const text = blockLabel(p);
    if (text) {
      parts.unshift(text.length > 40 ? text.slice(0, 39) + '…' : text);
    }
  }
  return parts.join(' › ');
};

/**
 * Pages ranked by how well their name or an alias matches, then blocks that
 * hold every word typed. A name nothing has yet can become a new page.
 */
export function searchItems(
  pages: IndexedPage[],
  query: string,
  recent: URI[] = []
): SearchItem[] {
  const words = wordsOf(query);
  if (!words.length) {
    const byPath = new Map(pages.map(p => [p.uri.path, p]));
    const shown = recent
      .map(uri => byPath.get(uri.path))
      .filter(Boolean)
      .map(p => pageItem(p));
    return shown.length ? [separator('Recent'), ...shown] : [];
  }
  const ranked = pages
    .map(page => {
      let best: { score: number; alias?: string } | null = null;
      for (const name of [page.name, ...page.keys]) {
        const score = fuzzyScore(query, name);
        if (score !== null && (!best || score > best.score)) {
          best = {
            score,
            alias: pageKey(name) === pageKey(page.name) ? undefined : name,
          };
        }
      }
      return best && { page, ...best };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || byRelevance(a.page, b.page))
    .slice(0, MAX_PAGES);
  const items: SearchItem[] = [];
  const exact = pages.some(p => p.keys.has(pageKey(query)));
  if (!exact) {
    items.push({
      label: `$(add) New page: ${query.trim()}`,
      create: query.trim(),
      alwaysShow: true,
    });
  }
  if (ranked.length) {
    items.push(
      separator('Pages'),
      ...ranked.map(r => pageItem(r.page, r.alias))
    );
  }
  const blocks: Array<{ item: SearchItem; score: number }> = [];
  for (const page of [...pages].sort(byRelevance)) {
    for (const block of page.blocks) {
      if (blocks.length >= MAX_BLOCKS) {
        break;
      }
      const text = foldForMatching(`${block.marker ?? ''} ${block.content}`);
      if (block.isPageProperties || !words.every(w => text.includes(w))) {
        continue;
      }
      // A phrase found whole, and found early, comes first
      const phrase = text.indexOf(words.join(' '));
      blocks.push({
        item: itemFor(page, block),
        score: phrase >= 0 ? 1000 - Math.min(phrase, 900) : 0,
      });
    }
  }
  if (blocks.length) {
    items.push(
      separator('Blocks'),
      ...blocks
        .map((b, i) => ({ ...b, i }))
        .sort((a, b) => b.score - a.score || a.i - b.i)
        .map(b => b.item)
    );
  }
  return items;
}

const pageItem = (page: IndexedPage, alias?: string): SearchItem => ({
  label: `$(${page.journalDate ? 'calendar' : 'file'}) ${page.name}`,
  description: alias ? `alias: ${alias}` : undefined,
  uri: page.uri,
  alwaysShow: true,
});

const itemFor = (
  page: IndexedPage,
  block: IndexedPage['blocks'][number]
): SearchItem => ({
  label: blockLabel(block) || '(empty)',
  description: page.name,
  detail: breadcrumb(block) || undefined,
  uri: page.uri,
  line: block.line,
  alwaysShow: true,
});

/** Tasks that are not done, grouped by marker */
export function taskItems(pages: IndexedPage[]): SearchItem[] {
  const groups = new Map<string, SearchItem[]>();
  for (const page of [...pages].sort(byRelevance)) {
    for (const block of page.blocks) {
      if (block.marker && !CLOSED.includes(block.marker)) {
        const group = groups.get(block.marker) ?? [];
        group.push({ ...itemFor(page, block), alwaysShow: false });
        groups.set(block.marker, group);
      }
    }
  }
  const order = [...ORDER, ...TASK_MARKERS.filter(m => !ORDER.includes(m))];
  return order
    .filter(m => groups.has(m))
    .flatMap(m => [separator(m), ...groups.get(m)]);
}

export async function openItem(item: SearchItem | undefined) {
  if (!item?.uri) {
    return;
  }
  const position = new vscode.Position(item.line ?? 0, 0);
  await vscode.window.showTextDocument(toVsCodeUri(item.uri), {
    selection:
      item.line === undefined
        ? undefined
        : new vscode.Range(position, position),
  });
}

const RECENT_KEY = 'logseq.recentPages';

export function registerSearch(
  index: BlockIndex,
  state: vscode.Memento,
  openPage: (name: string) => Promise<unknown>,
  isPage: (uri: vscode.Uri) => boolean
): vscode.Disposable[] {
  const recent = (): URI[] =>
    (state.get<string[]>(RECENT_KEY) ?? []).map(p => URI.file(p));
  const remember = (editor: vscode.TextEditor | undefined) => {
    const uri = editor?.document.uri;
    if (uri && isPage(uri)) {
      const path = fromVsCodeUri(uri).path;
      const list = (state.get<string[]>(RECENT_KEY) ?? []).filter(
        p => p !== path
      );
      void state.update(RECENT_KEY, [path, ...list].slice(0, 12));
    }
  };
  remember(vscode.window.activeTextEditor);
  return [
    vscode.window.onDidChangeActiveTextEditor(remember),
    vscode.commands.registerCommand('logseq.search', async () => {
      const pick = vscode.window.createQuickPick<SearchItem>();
      pick.placeholder = 'Search pages and blocks, or type a new page name';
      pick.matchOnDescription = false;
      pick.busy = true;
      pick.show();
      let pages: IndexedPage[] = [];
      const update = () => {
        pick.items = searchItems(pages, pick.value, recent());
      };
      pick.onDidChangeValue(update);
      pick.onDidAccept(() => {
        const [item] = pick.selectedItems;
        pick.hide();
        if (item?.create) {
          void openPage(item.create);
        } else {
          void openItem(item);
        }
      });
      pick.onDidHide(() => pick.dispose());
      pages = await index.getPages();
      pick.busy = false;
      update();
    }),
    vscode.commands.registerCommand('logseq.show-tasks', async () => {
      const items = taskItems(await index.getPages());
      if (!items.length) {
        vscode.window.showInformationMessage('Logseq: No open tasks.');
        return;
      }
      openItem(
        await vscode.window.showQuickPick(items, {
          placeHolder: 'Open tasks',
          matchOnDescription: true,
        })
      );
    }),
  ];
}
