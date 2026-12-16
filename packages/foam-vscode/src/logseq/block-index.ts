import {
  Emitter,
  Foam,
  LogseqBlock,
  LogseqGraph,
  LogseqPage,
  QueryContext,
  Resource,
  URI,
  pageKey,
  parseBlocks,
  parseJournalDate,
  parsePageProperties,
} from '@foam/core';

export interface IndexedPage extends LogseqPage {
  uri: URI;
}

/**
 * The blocks of every page, for the search and for queries. Built when first
 * asked for, then kept up to date with what is saved.
 */
export class BlockIndex {
  private pages = new Map<string, IndexedPage>();
  private stale = new Map<string, URI>();
  private started = false;
  private pending: Promise<void> = Promise.resolve();
  private emitter = new Emitter<void>();
  private subscriptions: Array<{ dispose(): void }>;
  onDidChange = this.emitter.event;

  constructor(private foam: Foam, private graph: LogseqGraph) {
    const changed = (resource: Resource) => {
      if (resource.type === 'note') {
        this.stale.set(resource.uri.path, resource.uri);
        this.emitter.fire();
      }
    };
    this.subscriptions = [
      foam.workspace.onDidAdd(changed),
      foam.workspace.onDidUpdate(e => changed(e.new)),
      foam.workspace.onDidDelete(changed),
    ];
  }

  async getPages(): Promise<IndexedPage[]> {
    if (!this.started) {
      this.started = true;
      for (const resource of this.foam.workspace.list()) {
        if (resource.type === 'note') {
          this.stale.set(resource.uri.path, resource.uri);
        }
      }
    }
    this.pending = this.pending.then(() => this.refresh());
    await this.pending;
    return Array.from(this.pages.values());
  }

  private async refresh() {
    const uris = Array.from(this.stale.values());
    this.stale.clear();
    const atOnce = 64;
    for (let i = 0; i < uris.length; i += atOnce) {
      await Promise.all(
        uris.slice(i, i + atOnce).map(uri => this.readPage(uri))
      );
    }
  }

  private async readPage(uri: URI) {
    const resource = this.foam.workspace.find(uri);
    const text = resource
      ? await this.foam.services.dataStore.read(uri).catch(() => null)
      : null;
    if (text === null) {
      this.pages.delete(uri.path);
      return;
    }
    const name = this.graph.pageName(resource);
    this.pages.set(uri.path, {
      uri,
      name,
      keys: new Set([name, ...resource.aliases.map(a => a.title)].map(pageKey)),
      journalDate: this.graph.journalDate(uri),
      properties: Object.fromEntries(
        parsePageProperties(text).map(p => [p.key, p.value])
      ),
      blocks: parseBlocks(text),
    });
  }

  queryContext(today = new Date()): QueryContext {
    return {
      today,
      canonical: key => {
        const page = this.graph.findPage(this.foam.workspace, key);
        return page ? pageKey(this.graph.pageName(page)) : key;
      },
      parseJournalTitle: title =>
        parseJournalDate(title, this.graph.config.journalTitleFormat),
    };
  }

  dispose() {
    this.subscriptions.forEach(s => s.dispose());
    this.emitter.dispose();
  }
}

/** One line standing for a block: marker, priority and its first line */
export const blockLabel = (block: LogseqBlock): string =>
  [
    block.marker,
    block.priority && `[#${block.priority}]`,
    block.content.split('\n')[0],
  ]
    .filter(Boolean)
    .join(' ');
