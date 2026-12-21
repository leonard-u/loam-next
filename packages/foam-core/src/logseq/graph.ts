import { Resource } from '../model/note';
import { URI } from '../model/uri';
import { FoamWorkspace, PageNaming } from '../model/workspace';
import { DEFAULT_LOGSEQ_CONFIG, LogseqConfig } from './config';
import { formatJournalDate, parseJournalDate } from './dates';
import { fileNameToPageName, pageKey, pageNameToFileName } from './page-name';

/** The extension of every page and journal file */
export const PAGE_EXTENSION = '.md';

interface PageIndex {
  revision: number;
  pages: Map<string, Resource>;
}

/**
 * How Logseq names pages: by file name, `title::`, `alias::` and, for
 * journals, by date. Every lookup of a note by name goes through this.
 */
export class LogseqGraph implements PageNaming {
  private indexes = new WeakMap<FoamWorkspace, PageIndex>();

  constructor(
    public readonly root: URI,
    public readonly config: LogseqConfig = DEFAULT_LOGSEQ_CONFIG
  ) {}

  private directory(uri: URI): 'journals' | 'other' {
    const prefix = this.root.joinPath(this.config.journalsDirectory).path + '/';
    return uri.path.startsWith(prefix) ? 'journals' : 'other';
  }

  /** The date of a journal file, `null` for any other file */
  journalDate(uri: URI): Date | null {
    return this.directory(uri) === 'journals'
      ? parseJournalDate(uri.getName(), this.config.journalFileFormat)
      : null;
  }

  journalTitle(date: Date): string {
    return formatJournalDate(date, this.config.journalTitleFormat);
  }

  journalUri(date: Date): URI {
    return this.root.joinPath(
      this.config.journalsDirectory,
      formatJournalDate(date, this.config.journalFileFormat) + PAGE_EXTENSION
    );
  }

  /** The name a page has because of where its file is and how it is called */
  pageNameFromUri(uri: URI): string {
    const date = this.journalDate(uri);
    return date ? this.journalTitle(date) : fileNameToPageName(uri.getName());
  }

  /** The file a page that does not exist yet belongs in */
  uriForNewPage(page: string): URI {
    const date = parseJournalDate(page, this.config.journalTitleFormat);
    return date
      ? this.journalUri(date)
      : this.root.joinPath(
          this.config.pagesDirectory,
          pageNameToFileName(page) + PAGE_EXTENSION
        );
  }

  pageName(resource: Resource): string {
    const title = resource.properties?.[TITLE_PROPERTY];
    return typeof title === 'string' && title
      ? title
      : this.pageNameFromUri(resource.uri);
  }

  findPage(workspace: FoamWorkspace, name: string): Resource | null {
    return this.index(workspace).get(pageKey(name)) ?? null;
  }

  identifierOf(workspace: FoamWorkspace, uri: URI): string | null {
    if (uri.getExtension() !== PAGE_EXTENSION) {
      return null;
    }
    const resource = workspace.find(uri);
    return resource ? this.pageName(resource) : this.pageNameFromUri(uri);
  }

  private index(workspace: FoamWorkspace): Map<string, Resource> {
    const known = this.indexes.get(workspace);
    if (known?.revision === workspace.revision) {
      return known.pages;
    }
    const pages = new Map<string, Resource>();
    const notes = workspace
      .list()
      .filter(r => r.type === 'note')
      .sort(Resource.sortByPath);
    const add = (name: string, resource: Resource) => {
      const key = pageKey(name);
      if (key && !pages.has(key)) {
        pages.set(key, resource);
      }
    };
    // A page's own name wins over another page's alias
    notes.forEach(r => add(this.pageName(r), r));
    notes.forEach(r => r.aliases.forEach(a => add(a.title, r)));
    this.indexes.set(workspace, { revision: workspace.revision, pages });
    return pages;
  }
}

/** Where the parser keeps a page's `title::`, apart from its other properties */
export const TITLE_PROPERTY = 'logseq-title';
