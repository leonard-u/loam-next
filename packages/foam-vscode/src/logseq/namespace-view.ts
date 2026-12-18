import * as vscode from 'vscode';
import { Foam, LogseqGraph, URI, pageKey } from '@foam/core';
import { fromVsCodeUri } from '../vscode/utils/vsc-utils';

export interface NamespaceNode {
  /** Full name, such as `A/B` */
  name: string;
  label: string;
  uri?: URI;
  parent?: NamespaceNode;
  children: NamespaceNode[];
}

/** Pages that are part of a namespace, as a tree; others are left out */
export function buildNamespaceTree(
  pages: Array<{ name: string; uri: URI }>
): NamespaceNode[] {
  const nodes = new Map<string, NamespaceNode>();
  const roots: NamespaceNode[] = [];
  const nodeFor = (name: string): NamespaceNode => {
    const key = pageKey(name);
    let node = nodes.get(key);
    if (!node) {
      const cut = name.lastIndexOf('/');
      node = { name, label: name.slice(cut + 1), children: [] };
      nodes.set(key, node);
      if (cut > 0) {
        node.parent = nodeFor(name.slice(0, cut));
        node.parent.children.push(node);
      } else {
        roots.push(node);
      }
    }
    return node;
  };
  const named = pages.filter(p => p.name.includes('/'));
  const parents = new Set(
    named.map(p => pageKey(p.name.slice(0, p.name.indexOf('/'))))
  );
  for (const page of pages) {
    if (page.name.includes('/') || parents.has(pageKey(page.name))) {
      nodeFor(page.name).uri = page.uri;
    }
  }
  const sort = (list: NamespaceNode[]) => {
    list.sort((a, b) => a.label.localeCompare(b.label));
    list.forEach(n => sort(n.children));
  };
  sort(roots);
  return roots;
}

export class NamespaceProvider
  implements vscode.TreeDataProvider<NamespaceNode>
{
  private emitter = new vscode.EventEmitter<void>();
  onDidChangeTreeData = this.emitter.event;
  private roots: NamespaceNode[] | undefined;
  private byUri = new Map<string, NamespaceNode>();

  constructor(private foam: Foam, private graph: LogseqGraph) {}

  refresh() {
    this.roots = undefined;
    this.emitter.fire();
  }

  private build(): NamespaceNode[] {
    if (!this.roots) {
      this.roots = buildNamespaceTree(
        this.foam.workspace
          .list()
          .filter(r => r.type === 'note' && !this.graph.journalDate(r.uri))
          .map(r => ({ name: this.graph.pageName(r), uri: r.uri }))
      );
      this.byUri.clear();
      const walk = (list: NamespaceNode[]) =>
        list.forEach(n => {
          if (n.uri) {
            this.byUri.set(n.uri.path, n);
          }
          walk(n.children);
        });
      walk(this.roots);
    }
    return this.roots;
  }

  nodeFor(uri: URI): NamespaceNode | undefined {
    this.build();
    return this.byUri.get(uri.path);
  }

  getChildren(node?: NamespaceNode): NamespaceNode[] {
    return node ? node.children : this.build();
  }

  getParent(node: NamespaceNode): NamespaceNode | undefined {
    return node.parent;
  }

  getTreeItem(node: NamespaceNode): vscode.TreeItem {
    const item = new vscode.TreeItem(
      node.label,
      node.children.length
        ? vscode.TreeItemCollapsibleState.Collapsed
        : vscode.TreeItemCollapsibleState.None
    );
    item.id = pageKey(node.name);
    item.tooltip = node.name;
    item.contextValue = node.uri ? 'page' : 'namespace';
    item.iconPath = new vscode.ThemeIcon(node.uri ? 'file' : 'circle-outline');
    if (node.children.length) {
      item.description = String(node.children.length);
    }
    item.command = {
      command: 'logseq.open-page',
      title: 'Open',
      arguments: [node.name],
    };
    return item;
  }
}

export function registerNamespaces(
  foam: Foam,
  graph: LogseqGraph,
  openPage: (name: string) => Promise<unknown>
): vscode.Disposable[] {
  const provider = new NamespaceProvider(foam, graph);
  const view = vscode.window.createTreeView('logseq.namespaces', {
    treeDataProvider: provider,
    showCollapseAll: true,
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => provider.refresh(), 500);
  };
  return [
    view,
    { dispose: () => clearTimeout(timer) },
    foam.workspace.onDidAdd(later),
    foam.workspace.onDidDelete(later),
    foam.workspace.onDidUpdate(e => {
      if (e.old.title !== e.new.title) {
        later();
      }
    }),
    vscode.commands.registerCommand('logseq.open-page', (name: string) =>
      openPage(name)
    ),
    vscode.commands.registerCommand('logseq.namespaces.reveal', async () => {
      const uri = vscode.window.activeTextEditor?.document.uri;
      const node = uri && provider.nodeFor(fromVsCodeUri(uri));
      if (!node) {
        vscode.window.showInformationMessage(
          'Logseq: This page is not part of a namespace.'
        );
        return;
      }
      await view.reveal(node, { select: true, focus: false, expand: true });
    }),
  ];
}
