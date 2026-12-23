import fs from 'fs';
import picomatch from 'picomatch';
import { Logger } from '../src/utils/log';
import { Range } from '../src/model/range';
import { URI } from '../src/model/uri';
import { FoamWorkspace } from '../src/model/workspace';
import { MarkdownResourceProvider } from '../src/services/markdown-provider';
import { Resource } from '../src/model/note';
import { createMarkdownParser } from '../src/services/markdown-parser';
import { IDataStore } from '../src/services/datastore';
import { LogseqGraph } from '../src/logseq/graph';

export { default as waitForExpect } from 'wait-for-expect';

Logger.setLevel('error');

/**
 * An in-memory data store for testing that stores file content in a Map.
 */
export class InMemoryDataStore implements IDataStore {
  private files = new Map<string, string>();

  /**
   * Sync helper for test setup — populate without going through the async API.
   */
  set(uri: URI, content: string): void {
    this.files.set(uri.path, content);
  }

  /**
   * Sync helper to clear all files.
   */
  clear(): void {
    this.files.clear();
  }

  async list(pattern?: string): Promise<URI[]> {
    const paths = Array.from(this.files.keys());
    if (!pattern) {
      return paths.map(p => URI.parse(p, 'file'));
    }
    // Workspace-relative pattern → match any file whose path ends with a
    // segment matching the pattern, which is what `**/<pattern>` selects.
    const isMatch = picomatch(`**/${pattern}`);
    return paths.filter(p => isMatch(p)).map(p => URI.parse(p, 'file'));
  }

  async read(uri: URI): Promise<string | null> {
    return this.files.get(uri.path) ?? null;
  }

  async write(uri: URI, content: string): Promise<void> {
    this.files.set(uri.path, content);
  }

  async delete(uri: URI): Promise<void> {
    this.files.delete(uri.path);
  }

  async move(from: URI, to: URI): Promise<void> {
    const content = this.files.get(from.path);
    if (content === undefined) {
      throw new Error(`InMemoryDataStore.move: source not found: ${from.path}`);
    }
    this.files.delete(from.path);
    this.files.set(to.path, content);
  }

  async exists(uri: URI): Promise<boolean> {
    return this.files.has(uri.path);
  }
}

export const TEST_DATA_DIR = URI.file(__dirname).joinPath('..', 'test-data');

const position = Range.create(0, 0, 0, 100);

/**
 * Default root for test workspaces. Tests that don't care about specific
 * workspace roots get one automatically so absolute-path resolution works
 * via the under-root branch of `resolveUri`.
 *
 * Tests that need to exercise multi-root behavior or specific paths can
 * pass their own `workspaceRoots`.
 */
const DEFAULT_TEST_ROOT = URI.file('/');

export const createTestWorkspace = (
  workspaceRoots: URI[] = [DEFAULT_TEST_ROOT],
  dataStore?: IDataStore,
  directoryMode: 'resolve' | 'disabled' = 'resolve'
) => {
  const workspace = new FoamWorkspace(workspaceRoots);
  const parser = createMarkdownParser();
  const provider = new MarkdownResourceProvider(
    dataStore ?? {
      read: _ => Promise.resolve(''),
      list: () => Promise.resolve([]),
      write: () => Promise.resolve(),
      delete: () => Promise.resolve(),
      move: () => Promise.resolve(),
      exists: () => Promise.resolve(false),
    },
    parser,
    ['.md'],
    directoryMode
  );
  workspace.registerProvider(provider);
  return workspace;
};

export const createTestNote = (params: {
  uri: string;
  title?: string;
  links?: Array<{ slug: string; definitionUrl?: string } | { to: string }>;
  tags?: string[];
  aliases?: string[];
  sections?: string[];
  root?: URI;
  type?: string;
  properties?: Record<string, unknown>;
}): Resource => {
  const root = params.root ?? URI.file('/');
  return {
    uri: root.resolve(params.uri),
    type: params.type ?? 'note',
    properties: params.properties ?? {},
    title: params.title ?? URI.file(params.uri).getBasename(),
    sections:
      params.sections?.map(label => ({
        label,
        level: 1,
        range: Range.create(0, 0, 1, 0),
        headingRange: Range.create(0, 0, 0, 0),
        labelRange: Range.create(0, 0, 0, 0),
      })) ?? [],
    blocks: [],
    tags:
      params.tags?.map(t => ({
        label: t,
        range: Range.create(0, 0, 0, 0),
      })) ?? [],
    aliases:
      params.aliases?.map(a => ({
        title: a,
        range: Range.create(0, 0, 0, 0),
      })) ?? [],
    links: params.links
      ? params.links.map((link, index) => {
          const range = Range.create(
            position.start.line + index,
            position.start.character,
            position.start.line + index,
            position.end.character
          );
          return 'slug' in link
            ? {
                type: 'wikilink',
                range: range,
                rawText: `[[${link.slug}]]`,
                isEmbed: false,
                definition: link.definitionUrl
                  ? {
                      label: link.slug,
                      url: link.definitionUrl,
                      range: Range.create(0, 0, 0, 0),
                    }
                  : link.slug,
              }
            : {
                type: 'link',
                range: range,
                rawText: `[link text](${link.to})`,
                isEmbed: false,
              };
        })
      : [],
    footnotes: [],
    tasks: [],
  };
};

const testParser = createMarkdownParser();

export const createNoteFromMarkdown = (
  uri: string,
  text: string,
  root: URI = URI.file('/')
): Resource => testParser.parse(root.resolve(uri), text);

export const wait = (ms: number) =>
  new Promise(resolve => setTimeout(resolve, ms));

const chars = 'abcdefghijklmnopqrstuvwyxzABCDEFGHIJKLMNOPQRSTUVWYXZ1234567890';
export const randomString = (len = 5) =>
  new Array(len)
    .fill('')
    .map(() => chars.charAt(Math.floor(Math.random() * chars.length)))
    .join('');

export const getRandomURI = () =>
  URI.file('/random-uri-root/' + randomString() + '.md');

export const readFileFromFs = async (uri: URI) =>
  (await fs.promises.readFile(uri.toFsPath())).toString();

/** The `id::` of the first block on page `i` of a Logseq test graph */
const logseqTestBlockId = (i: number) =>
  `00000000-0000-4000-8000-${i.toString(16).padStart(12, '0')}`;

/**
 * The files of a Logseq graph of `pages` pages, a fifth of them journals,
 * relative to the graph folder. Every page has nested blocks, tasks, tags,
 * properties, a block reference and links to other pages; every fourth other
 * page sits in a namespace. The same `pages` always gives the same files.
 */
function logseqTestPages(pages: number): Array<{ path: string; text: string }> {
  const journals = Math.floor(pages / 5);
  const name = (i: number) =>
    i < journals ? null : i % 4 === 0 ? `Area ${i % 5}/Page ${i}` : `Page ${i}`;
  const linkable = (i: number) =>
    name(i) ?? name(journals + (i % (pages - journals)));
  return Array.from({ length: pages }, (_, i) => {
    const page = name(i);
    const path =
      page === null
        ? `journals/${new Date(Date.UTC(2024, 0, 1 + i))
            .toISOString()
            .slice(0, 10)
            .replace(/-/g, '_')}.md`
        : `pages/${page.replace('/', '___')}.md`;
    const text = [
      `type:: ${page === null ? 'journal' : 'note'}`,
      `tags:: topic-${i % 10}`,
      '',
      `- Notes on [[${linkable((i + 1) % pages)}]] and the garden #tag-${
        i % 10
      }`,
      `  id:: ${logseqTestBlockId(i)}`,
      `\t- TODO Water the plants for [[${linkable((i + 7) % pages)}]]`,
      '\t  priority:: high',
      `\t- See ((${logseqTestBlockId((i + pages - 1) % pages)}))`,
      '\t\t- A plain line with **bold** text and a [link](https://example.com)',
      '- DONE Read about #garden design',
      `\t- LATER Plan the next step for [[${linkable((i + 13) % pages)}]]`,
      '',
    ].join('\n');
    return { path, text };
  });
}

/**
 * A Logseq graph of `pages` pages in an in-memory data store, for benchmarks
 * and tests. `texts` maps each file's path to its text.
 */
export function createLogseqTestGraph(pages: number): {
  root: URI;
  graph: LogseqGraph;
  dataStore: InMemoryDataStore;
  texts: Map<string, string>;
} {
  const root = URI.file('/logseq-graph');
  const dataStore = new InMemoryDataStore();
  const texts = new Map<string, string>();
  for (const { path, text } of logseqTestPages(pages)) {
    const uri = root.joinPath(path);
    dataStore.set(uri, text);
    texts.set(uri.path, text);
  }
  return { root, graph: new LogseqGraph(root), dataStore, texts };
}

/**
 * Writes the files of {@link createLogseqTestGraph} to the folder `dir`, with
 * an empty `logseq/config.edn` so that the extension starts in it
 */
export function writeLogseqTestGraph(pages: number, dir: string): void {
  const root = URI.file(dir);
  const files = [
    { path: 'logseq/config.edn', text: '{}\n' },
    ...logseqTestPages(pages),
  ];
  for (const { path, text } of files) {
    const uri = root.joinPath(path);
    fs.mkdirSync(uri.getDirectory().toFsPath(), { recursive: true });
    fs.writeFileSync(uri.toFsPath(), text);
  }
}
