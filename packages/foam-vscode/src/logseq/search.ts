import * as vscode from 'vscode';
import { TASK_MARKERS, URI, foldForMatching } from '@foam/core';
import { toVsCodeUri } from '../vscode/utils/vsc-utils';
import { BlockIndex, IndexedPage, blockLabel } from './block-index';

const MAX_PAGES = 20;
const MAX_BLOCKS = 200;
const CLOSED = ['DONE', 'CANCELED', 'CANCELLED'];
/** What is being worked on comes first */
const ORDER = ['DOING', 'NOW', 'IN-PROGRESS', 'STARTED', 'TODO', 'LATER'];

export interface SearchItem extends vscode.QuickPickItem {
  uri?: URI;
  line?: number;
}

const separator = (label: string): SearchItem => ({
  label,
  kind: vscode.QuickPickItemKind.Separator,
});

/** Latest journals first, then the other pages by name */
const byRelevance = (a: IndexedPage, b: IndexedPage) =>
  (b.journalDate?.getTime() ?? 0) - (a.journalDate?.getTime() ?? 0) ||
  a.name.localeCompare(b.name);

/** Pages whose name, and blocks whose text, hold every word of `query` */
export function searchItems(pages: IndexedPage[], query: string): SearchItem[] {
  const words = foldForMatching(query.toLowerCase())
    .split(/\s+/)
    .filter(Boolean);
  const matches = (text: string) => {
    const folded = foldForMatching(text.toLowerCase());
    return words.every(w => folded.includes(w));
  };
  const sorted = [...pages].sort(byRelevance);
  const joined = words.join(' ');
  const rank = (page: IndexedPage) => {
    const name = foldForMatching(page.name.toLowerCase());
    return name === joined ? 0 : name.startsWith(joined) ? 1 : 2;
  };
  const found = sorted
    .filter(p => matches([p.name, ...p.keys].join(' ')))
    .sort((a, b) => (words.length ? rank(a) - rank(b) : 0))
    .slice(0, MAX_PAGES);
  const items: SearchItem[] = found.length
    ? [
        separator('Pages'),
        ...found.map(p => ({
          label: `$(file) ${p.name}`,
          uri: p.uri,
          alwaysShow: true,
        })),
      ]
    : [];
  if (!words.length) {
    return items;
  }
  const blocks: SearchItem[] = [];
  for (const page of sorted) {
    for (const block of page.blocks) {
      if (blocks.length >= MAX_BLOCKS) {
        break;
      }
      const text = `${block.marker ?? ''} ${block.content}`;
      if (!block.isPageProperties && matches(text)) {
        blocks.push(itemFor(page, block));
      }
    }
  }
  return blocks.length ? [...items, separator('Blocks'), ...blocks] : items;
}

const itemFor = (
  page: IndexedPage,
  block: IndexedPage['blocks'][number]
): SearchItem => ({
  label: blockLabel(block) || '(empty)',
  description: page.name,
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

export function registerSearch(index: BlockIndex): vscode.Disposable[] {
  return [
    vscode.commands.registerCommand('logseq.search', async () => {
      const pick = vscode.window.createQuickPick<SearchItem>();
      pick.placeholder = 'Search pages and blocks';
      pick.busy = true;
      pick.show();
      let pages: IndexedPage[] = [];
      const update = () => {
        pick.items = searchItems(pages, pick.value);
      };
      pick.onDidChangeValue(update);
      pick.onDidAccept(() => {
        const [item] = pick.selectedItems;
        pick.hide();
        openItem(item);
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
