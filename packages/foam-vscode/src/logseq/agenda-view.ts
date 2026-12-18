import * as vscode from 'vscode';
import { AgendaEntry, AgendaGroup, LogseqGraph, buildAgenda } from '@foam/core';
import { toVsCodeUri } from '../vscode/utils/vsc-utils';
import { BlockIndex, IndexedPage, blockLabel } from './block-index';

type Node = AgendaGroup<IndexedPage> | AgendaEntry<IndexedPage>;
const isGroup = (n: Node): n is AgendaGroup<IndexedPage> => 'entries' in n;

/** SCHEDULED and DEADLINE blocks by day, in the Logseq sidebar */
export class AgendaProvider implements vscode.TreeDataProvider<Node> {
  private emitter = new vscode.EventEmitter<void>();
  onDidChangeTreeData = this.emitter.event;

  constructor(
    private index: BlockIndex,
    private graph: LogseqGraph,
    private today = () => new Date()
  ) {}

  refresh() {
    this.emitter.fire();
  }

  async getChildren(node?: Node): Promise<Node[]> {
    if (node) {
      return isGroup(node) ? node.entries : [];
    }
    return buildAgenda(await this.index.getPages(), this.today());
  }

  groupLabel(group: AgendaGroup<IndexedPage>): string {
    if (group.kind !== 'day') {
      return group.kind === 'overdue' ? 'Overdue' : 'Later';
    }
    const now = this.today();
    const days = Math.round(
      (group.date.getTime() -
        new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) /
        86400000
    );
    const title = this.graph.journalTitle(group.date);
    return days === 0
      ? `Today · ${title}`
      : days === 1
      ? `Tomorrow · ${title}`
      : title;
  }

  getTreeItem(node: Node): vscode.TreeItem {
    if (isGroup(node)) {
      const item = new vscode.TreeItem(
        this.groupLabel(node),
        node.kind === 'later'
          ? vscode.TreeItemCollapsibleState.Collapsed
          : vscode.TreeItemCollapsibleState.Expanded
      );
      item.description = String(node.entries.length);
      return item;
    }
    const item = new vscode.TreeItem(blockLabel(node.block) || '(empty)');
    item.description = [
      node.time,
      node.kind === 'deadline' ? 'deadline' : undefined,
      node.page.name,
    ]
      .filter(Boolean)
      .join(' · ');
    item.tooltip = [
      node.kind === 'deadline' ? 'Deadline' : 'Scheduled',
      this.graph.journalTitle(node.date),
      node.time,
    ]
      .filter(Boolean)
      .join(' ');
    item.iconPath = new vscode.ThemeIcon(
      node.kind === 'deadline' ? 'flame' : 'calendar'
    );
    item.command = {
      command: 'vscode.open',
      title: 'Open',
      arguments: [
        toVsCodeUri(node.page.uri),
        {
          selection: new vscode.Range(node.block.line, 0, node.block.line, 0),
        },
      ],
    };
    return item;
  }
}

export function registerAgenda(
  index: BlockIndex,
  graph: LogseqGraph
): vscode.Disposable[] {
  const provider = new AgendaProvider(index, graph);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => provider.refresh(), 500);
  };
  // "Today" moves on even when nothing changes
  const hourly = setInterval(() => provider.refresh(), 60 * 60 * 1000);
  return [
    vscode.window.registerTreeDataProvider('logseq.agenda', provider),
    index.onDidChange(later),
    { dispose: () => (clearTimeout(timer), clearInterval(hourly)) },
    vscode.commands.registerCommand('logseq.agenda.refresh', () =>
      provider.refresh()
    ),
  ];
}
