import { InMemoryDataStore } from '../../test/test-utils';
import { bootstrap } from '../model/foam';
import { URI } from '../model/uri';
import { computeWikilinkRenameEdits } from '../services/link-integrity';
import { createMarkdownParser } from '../services/markdown-parser';
import { MarkdownResourceProvider } from '../services/markdown-provider';
import { blockAt, markerAt, nextMarker, parseBlocks } from './blocks';
import { parseLogseqConfig } from './config';
import { formatJournalDate, formatTimestamp, parseJournalDate } from './dates';
import { LogseqGraph } from './graph';
import { fileNameToPageName, pageKey, pageNameToFileName } from './page-name';
import { createLogseqParserPlugin, parsePageProperties } from './parser-plugin';
import { findQueries, LogseqPage, runQuery } from './query';
import { cellAtPosition, findTable, formatTable } from './table';
import { buildAgenda, monthWeeks } from './agenda';
import { expandDynamicVariables, templateLines } from './templates';
import { fuzzyScore } from './fuzzy';
import { previewSpans } from './preview';
import {
  backspaceInBlock,
  enterInBlock,
  indentUnit,
  moveBlock,
  shiftBlocks,
  softBreak,
} from './outliner';

const ROOT = URI.file('/graph');

/** Keeps paths as they are; the test store would decode the `%23` in them */
class LiteralDataStore extends InMemoryDataStore {
  private paths: URI[] = [];
  set(uri: URI, content: string) {
    super.set(uri, content);
    this.paths.push(uri);
  }
  async list() {
    return this.paths;
  }
}

async function load(
  files: Record<string, string>,
  config = '{:journal/page-title-format "yyyy-MM-dd EEEE"}'
) {
  const store = new LiteralDataStore();
  for (const [path, text] of Object.entries(files)) {
    store.set(ROOT.joinPath(path), text);
  }
  const graph = new LogseqGraph(ROOT, parseLogseqConfig(config));
  const parser = createMarkdownParser([createLogseqParserPlugin(graph)]);
  const foam = await bootstrap({
    roots: [ROOT],
    dataStore: store,
    parser,
    providers: [
      new MarkdownResourceProvider(store, parser, ['.md'], 'disabled'),
    ],
    naming: graph,
    timingLogLevel: 'off',
  });
  const targets = (path: string) =>
    foam.graph
      .getLinks(ROOT.joinPath(path))
      .map(c =>
        c.target.isPlaceholder() ? `?${c.target.path}` : c.target.path
      );
  return { foam, graph, targets, parser };
}

describe('journal dates', () => {
  const date = new Date(2026, 11, 16);
  it.each([
    ['MMM do, yyyy', 'Dec 16th, 2026'],
    ['yyyy-MM-dd EEEE', '2026-12-16 Wednesday'],
    ['EEEE, dd.MM.yyyy', 'Wednesday, 16.12.2026'],
    ['E, dd-MM-yyyy', 'Wed, 16-12-2026'],
    ['EEE, yyyy/MM/dd', 'Wed, 2026/12/16'],
    ['do MMMM yyyy', '16th December 2026'],
    ['yyyy_MM_dd', '2026_12_16'],
    ['yyyy年MM月dd日', '2026年12月16日'],
  ])('writes and reads %s', (format, text) => {
    expect(formatJournalDate(date, format)).toEqual(text);
    expect(parseJournalDate(text, format)).toEqual(date);
  });

  it('uses the right ordinals', () => {
    const days = [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31];
    expect(
      days.map(d => formatJournalDate(new Date(2026, 0, d), 'do')).join(' ')
    ).toEqual('1st 2nd 3rd 4th 11th 12th 13th 21st 22nd 23rd 31st');
  });

  it('refuses dates that do not exist', () => {
    expect(parseJournalDate('2026-02-31', 'yyyy-MM-dd')).toBeNull();
    expect(parseJournalDate('2026-12-16 Monday', 'yyyy-MM-dd EEEE')).toBeNull();
    expect(parseJournalDate('Projekt', 'MMM do, yyyy')).toBeNull();
  });
});

describe('timestamps', () => {
  it.each([
    ['HH:mm', '09:05'],
    ['**HH:mm**', '**09:05**'],
    ['[H:mm:ss]', '[9:05:07]'],
    ['hh:mm a', '09:05 AM'],
    ["HH:mm 'Uhr'", '09:05 Uhr'],
    ['dd.MM.yyyy HH:mm', '16.12.2026 09:05'],
    ['### HH:mm', '### 09:05'],
  ])('writes %s', (format, text) => {
    expect(formatTimestamp(new Date(2026, 11, 16, 9, 5, 7), format)).toEqual(
      text
    );
  });
  it('knows noon and midnight', () => {
    const at = (hour: number) =>
      formatTimestamp(new Date(2026, 0, 1, hour), 'h a');
    expect([at(0), at(12), at(23)]).toEqual(['12 AM', '12 PM', '11 PM']);
  });
});

describe('config.edn', () => {
  it('reads settings and skips commented ones', () => {
    const config = parseLogseqConfig(`{:meta/version 1
 ;; :journal/page-title-format "MMM do, yyyy"
 :journal/page-title-format "EEEE, dd.MM.yyyy" ; mine
 :hidden ["/private" "../x;y"]
 :pages-directory "notes"}`);
    expect(config).toEqual({
      journalTitleFormat: 'EEEE, dd.MM.yyyy',
      journalFileFormat: 'yyyy_MM_dd',
      journalsDirectory: 'journals',
      pagesDirectory: 'notes',
      hidden: ['private', '../x;y'],
      workflow: ['TODO', 'DOING', 'DONE'],
      journalTemplate: undefined,
      startOfWeek: 0,
    });
  });
});

describe('page names', () => {
  it.each([
    ['A/B/C', 'A___B___C'],
    ['What is this?', 'What is this%3F'],
    ['C#', 'C%23'],
    ['Überblick', 'Überblick'],
    ['100%', '100%'],
    ['50%25', '50%2525'],
    ['a___b', 'a%5F%5F%5Fb'],
    ['10:30 "x"', '10%3A30 %22x%22'],
  ])('stores %s as %s and back', (page, file) => {
    expect(pageNameToFileName(page)).toEqual(file);
    expect(fileNameToPageName(file)).toEqual(page);
  });
  it('avoids names Windows reserves', () => {
    expect(pageNameToFileName('con')).toEqual('con___');
    expect(fileNameToPageName('con___')).toEqual('con');
  });
});

describe('links', () => {
  const files = {
    'pages/Projekt___Alpha.md':
      'alias:: Alpha, [[Alpha, der Erste]]\ntags:: projekt, #Idee, [[Long Tag]]\n\n- text',
    'pages/Projekt___Alpha___Notes.md': '- deep',
    'pages/Notes.md': '- other',
    'pages/Idee.md': '- x',
    'pages/Long Tag.md': '- x',
    'pages/C%23.md': '- x',
    'pages/file-name.md': 'title:: Echter Name\n\n- x',
    'journals/2026_12_16.md': '- heute\n# Überschrift',
    'pages/index.md': [
      '- [[Projekt/Alpha]] [[projekt/alpha/notes]] [[Notes]]',
      '- [[Alpha]] [[Alpha, der Erste]] [[2026-12-16 Wednesday]]',
      '- #Idee #[[Long Tag]] #Projekt/Alpha [[C#]] [[Echter Name]]',
      '- [[Gibt/Es/Nicht]] `#code`',
    ].join('\n'),
  };

  it('resolves namespaces, aliases, journals, tags and titles', async () => {
    const { targets } = await load(files);
    expect(targets('pages/index.md').sort()).toEqual(
      [
        '/graph/pages/Projekt___Alpha.md',
        '/graph/pages/Projekt___Alpha___Notes.md',
        '/graph/pages/Notes.md',
        '/graph/pages/Projekt___Alpha.md',
        '/graph/pages/Projekt___Alpha.md',
        '/graph/journals/2026_12_16.md',
        '/graph/pages/Idee.md',
        '/graph/pages/Long Tag.md',
        '/graph/pages/Projekt___Alpha.md',
        '/graph/pages/C%23.md',
        '/graph/pages/file-name.md',
        '?Gibt/Es/Nicht',
      ].sort()
    );
    expect(targets('pages/Projekt___Alpha.md').sort()).toEqual(
      [
        '/graph/pages/Idee.md',
        '/graph/pages/Long Tag.md',
        '/graph/pages/Projekt___Alpha.md',
        '?Alpha, der Erste',
        '?projekt',
      ]
        .filter(t => t !== '?Alpha, der Erste')
        .sort()
    );
  });

  it('titles notes the way Logseq does', async () => {
    const { foam } = await load(files);
    const titles = foam.workspace.list().map(r => r.title);
    expect(titles).toEqual(
      expect.arrayContaining([
        'Projekt/Alpha/Notes',
        '2026-12-16 Wednesday',
        'Echter Name',
        'C#',
      ])
    );
  });

  it('puts new pages where Logseq would', async () => {
    const { graph } = await load({});
    expect(graph.uriForNewPage('A/B/C').path).toEqual(
      '/graph/pages/A___B___C.md'
    );
    expect(graph.uriForNewPage('2026-12-17 Thursday').path).toEqual(
      '/graph/journals/2026_12_17.md'
    );
  });

  it('follows aliases and pages as they come and go', async () => {
    const { foam, targets, parser } = await load({
      'pages/a.md': '- [[Neu]] [[N/X]]',
      'pages/b.md': '- b',
    });
    expect(targets('pages/a.md')).toEqual(['?Neu', '?N/X']);
    const b = ROOT.joinPath('pages/b.md');
    foam.workspace.set(parser.parse(b, 'alias:: Neu\n\n- b'));
    const nx = ROOT.joinPath('pages/N___X.md');
    foam.workspace.set(parser.parse(nx, '- x'));
    expect(targets('pages/a.md')).toEqual([b.path, nx.path]);
    foam.workspace.set(parser.parse(b, '- b'));
    foam.workspace.delete(nx);
    expect(targets('pages/a.md')).toEqual(['?Neu', '?N/X']);
  });

  it('rewrites links on rename, leaving aliases alone', async () => {
    const { foam } = await load({
      'pages/A___B.md': 'alias:: Kurz\n\n- x',
      'pages/x.md': 'tags:: A/B\n\n- [[A/B]] #A/B #[[A/B]] [[Kurz]]',
    });
    const edits = computeWikilinkRenameEdits(
      foam.workspace,
      foam.graph,
      ROOT.joinPath('pages/A___B.md'),
      ROOT.joinPath('pages/A___Neuer Name.md')
    );
    expect(
      edits
        .map(e => [e.edit.range.start.character, e.edit.newText])
        .sort((a, b) => Number(a[0]) - Number(b[0]))
    ).toEqual([
      [2, '[[A/Neuer Name]]'],
      [7, 'A/Neuer Name'],
      [10, '#[[A/Neuer Name]]'],
      [16, '[[A/Neuer Name]]'],
    ]);
  });
});

describe('blocks', () => {
  const text = [
    'tags:: projekt',
    '',
    '- TODO [#A] Konzept [[A]]',
    '  collapsed:: true',
    '  id:: 1234',
    '\t- Kind #b',
    '\t  zweite Zeile',
    '\t\t- Enkel',
    '- ```js',
    '  - kein Block #nope',
    '  ```',
    '- DOING Rest',
  ].join('\n');

  it('reads the tree', () => {
    const blocks = parseBlocks(text);
    expect(
      blocks.map(b => [b.line, b.endLine, b.treeEndLine, b.parent?.line])
    ).toEqual([
      [0, 0, 0, undefined],
      [2, 4, 7, undefined],
      [5, 6, 7, 2],
      [7, 7, 7, 5],
      [8, 10, 10, undefined],
      [11, 11, 11, undefined],
    ]);
    expect(blocks[0].isPageProperties).toBe(true);
    expect(blocks[1]).toMatchObject({
      marker: 'TODO',
      priority: 'A',
      content: 'Konzept [[A]]',
      collapsed: true,
      hasChildren: true,
      properties: { id: '1234', collapsed: 'true' },
    });
    expect(blocks[2].content).toEqual('Kind #b\nzweite Zeile');
    expect([...blocks[4].refs]).toEqual([]);
    expect(blockAt(blocks, 6).line).toEqual(5);
  });
});

describe('tasks', () => {
  it('finds the marker', () => {
    expect(markerAt('\t- TODO x')).toEqual({
      marker: 'TODO',
      start: 3,
      end: 7,
    });
    expect(markerAt('- TODOs')).toEqual({
      marker: undefined,
      start: 2,
      end: 2,
    });
    expect(markerAt('- ## DOING x').start).toEqual(5);
  });
  it('goes through the workflow', () => {
    const cycle = (first: string | undefined, config: string) => {
      const { workflow } = parseLogseqConfig(config);
      const seen = [first];
      for (let i = 0; i < 4; i++) {
        seen.push(nextMarker(seen[seen.length - 1], workflow));
      }
      return seen;
    };
    expect(cycle(undefined, '{}')).toEqual([
      undefined,
      'TODO',
      'DOING',
      'DONE',
      undefined,
    ]);
    expect(cycle('TODO', '{:preferred-workflow :now}')).toEqual([
      'TODO',
      'NOW',
      'DONE',
      undefined,
      'LATER',
    ]);
    expect(nextMarker('WAITING', ['TODO', 'DOING', 'DONE'])).toEqual('TODO');
  });
  it('leaves out the logbook', () => {
    const [block] = parseBlocks(
      '- DONE x\n  :LOGBOOK:\n  CLOCK: [2026-12-16 Wed 10:00:00]\n  :END:\n  y'
    );
    expect(block.content).toEqual('x\ny');
  });
});

describe('queries', () => {
  const page = (name: string, text: string, journalDate = null) =>
    ({
      name,
      keys: new Set([pageKey(name)]),
      journalDate,
      properties: Object.fromEntries(
        parsePageProperties(text).map(p => [p.key, p.value])
      ),
      blocks: parseBlocks(text),
    } as LogseqPage);
  const pages = [
    page(
      'Projekt/A',
      'tags:: projekt, aktiv\n\n- TODO eins [[X]]\n\t- TODO zwei\n- DONE drei #X\n- [#B] DOING\n- {{query (task TODO)}}'
    ),
    page('Projekt/B', 'status:: offen\n\n- LATER vier\n  owner:: [[Leo]]'),
    page('j1', '- TODO fünf', new Date(2026, 11, 15)),
    page('j2', '- sechs [[Ix]]', new Date(2026, 10, 1)),
  ];
  const run = (query: string) =>
    runQuery(query, pages, {
      today: new Date(2026, 11, 16),
      canonical: k => (k === 'ix' ? 'x' : k),
      parseJournalTitle: t => parseJournalDate(t, 'yyyy-MM-dd'),
    }).map(r => r.block?.content ?? r.page.name);

  it.each([
    ['[[X]]', ['sechs [[Ix]]', 'eins [[X]]', 'drei #X']],
    ['(and [[X]] (task TODO))', ['eins [[X]]']],
    ['(todo todo later)', ['fünf', 'eins [[X]]', 'vier']],
    ['(and (task TODO) (not [[X]]))', ['fünf']],
    ['(or (task DONE) (task LATER))', ['drei #X', 'vier']],
    ['(between -7d today)', ['fünf']],
    ['(between [[2026-10-30]] [[2026-11-02]])', ['sechs [[Ix]]']],
    ['(property owner [[Leo]])', ['vier']],
    ['(property :owner "Leo")', ['vier']],
    ['(page-property status offen)', ['Projekt/B']],
    ['(page-tags [[aktiv]])', ['Projekt/A']],
    ['(namespace [[Projekt]])', ['Projekt/A', 'Projekt/B']],
    ['(and (page [[Projekt/A]]) (task DONE))', ['drei #X']],
    ['"sechs"', ['sechs [[Ix]]']],
    ['(and (task TODO) (sort-by created-at desc))', ['fünf', 'eins [[X]]']],
  ])('runs %s', (query, expected) => {
    expect(run(query)).toEqual(expected);
  });

  it('says what it cannot run', () => {
    expect(() => run('(sample 5 (task TODO))')).toThrow('not supported');
    expect(() => run('(and (task TODO)')).toThrow('Missing closing');
  });

  it('finds queries in a line', () => {
    expect(findQueries('- {{query (task TODO)}} x')).toEqual([
      { start: 2, end: 23, query: '(task TODO)' },
    ]);
  });
});

describe('tables', () => {
  const lines = [
    '- text',
    '\t- |Name|Betrag|',
    '\t  |--|--:|',
    '\t  |Äpfel \\| Birnen|5|',
    '\t  |日本|1000',
    '\t- |a|',
  ];
  it('formats a table inside a bullet', () => {
    const table = findTable(lines, 3);
    expect([table.startLine, table.endLine]).toEqual([1, 4]);
    const formatted = formatTable(table);
    expect(formatted.lines).toEqual([
      '\t- | Name            | Betrag |',
      '\t  | --------------- | -----: |',
      '\t  | Äpfel \\| Birnen |      5 |',
      '\t  | 日本            |   1000 |',
    ]);
    const { line, start, end } = formatted.cell(2, 1);
    expect(line).toEqual(4);
    expect(formatted.lines[3].slice(start, end)).toEqual('1000');
  });
  it('knows the cell at the cursor', () => {
    const table = findTable(lines, 3);
    // Within the last cell, and behind the last pipe
    for (const character of [21, 22]) {
      expect(cellAtPosition(table, lines[3], 3, character)).toEqual({
        row: 1,
        column: 1,
      });
    }
  });
  it('is stable and ignores what is not a table', () => {
    const once = formatTable(findTable(lines, 1)).lines;
    expect(formatTable(findTable(once, 0)).lines).toEqual(once);
    expect(findTable(lines, 0)).toBeNull();
    expect(findTable(lines, 5)).toBeNull();
  });
});

describe('agenda', () => {
  const page = (name: string, text: string) =>
    ({
      name,
      keys: new Set([name]),
      journalDate: null,
      properties: {},
      blocks: parseBlocks(text),
    } as LogseqPage);
  const pages = [
    page(
      'A',
      [
        '- TODO Steuer',
        '  DEADLINE: <2026-12-10 Thu>',
        '- TODO Anruf',
        '  SCHEDULED: <2026-12-18 Fri 14:30 .+1w>',
        '- Termin',
        '  SCHEDULED: <2026-12-18 Fri 09:00>',
        '- DONE Erledigt',
        '  SCHEDULED: <2026-12-17 Thu>',
        '- LATER Urlaub',
        '  SCHEDULED: <2027-03-01 Mon>',
        '- ```',
        '  SCHEDULED: <2026-12-18 Fri>',
        '  ```',
      ].join('\n')
    ),
    page(
      'B',
      '- NOW Bericht\n  SCHEDULED: <2026-12-19 Sat> DEADLINE: <2026-12-21 Mon>'
    ),
  ];

  it('reads planning lines out of the content', () => {
    const [block] = pages[1].blocks;
    expect(block.content).toEqual('Bericht');
    expect(block.scheduled).toEqual({ date: new Date(2026, 11, 19) });
    expect(block.deadline.date).toEqual(new Date(2026, 11, 21));
    expect(pages[0].blocks[1].scheduled.time).toEqual('14:30');
  });

  it('groups open blocks by day', () => {
    const groups = buildAgenda(pages, new Date(2026, 11, 18, 8)).map(g => [
      g.kind,
      g.date?.getDate(),
      g.entries.map(e => `${e.kind[0]} ${e.block.content}`),
    ]);
    expect(groups).toEqual([
      ['overdue', undefined, ['d Steuer']],
      ['day', 18, ['s Termin', 's Anruf']],
      ['day', 19, ['s Bericht']],
      ['day', 21, ['d Bericht']],
      ['later', undefined, ['s Urlaub']],
    ]);
  });
});

describe('calendar', () => {
  const days = (weeks: Date[][]) => weeks.map(w => w.map(d => d.getDate()));
  it('lays out a month from Monday or Sunday', () => {
    const monday = monthWeeks(2026, 11, 0);
    expect(days(monday)[0]).toEqual([30, 1, 2, 3, 4, 5, 6]);
    expect(days(monday)).toHaveLength(5);
    expect(days(monthWeeks(2026, 11, 6))[0]).toEqual([29, 30, 1, 2, 3, 4, 5]);
    expect(days(monthWeeks(2021, 1, 0))).toHaveLength(4);
  });
  it('reads the start of the week and the journal template', () => {
    const config = parseLogseqConfig(
      '{:start-of-week 6 :default-templates {:journals "Daily"}}'
    );
    expect([config.startOfWeek, config.journalTemplate]).toEqual([6, 'Daily']);
  });
});

describe('templates', () => {
  const ctx = {
    now: new Date(2026, 11, 18, 9, 5),
    currentPage: 'Projekt/A',
    journalTitle: (d: Date) => formatJournalDate(d, 'yyyy-MM-dd EEEE'),
  };
  it('fills in dynamic variables', () => {
    expect(
      expandDynamicVariables(
        '<% today %> <%Yesterday%> <% time %> <% current page %> <% next monday %> <% last friday %> <% foo %>',
        ctx
      )
    ).toEqual(
      '[[2026-12-18 Friday]] [[2026-12-17 Thursday]] 09:05 [[Projekt/A]] [[2026-12-21 Monday]] [[2026-12-11 Friday]] <% foo %>'
    );
  });
  const text = [
    '- Vorlagen',
    '\t- Tag',
    '\t  template:: Tag',
    '\t  template-including-parent:: false',
    '\t\t- ## Plan',
    '\t\t\t- TODO <% today %>',
    '\t\t  zweite Zeile',
    '\t\t- Notizen',
    '\t- Meeting',
    '\t  template:: Meeting',
    '\t  id:: 6570a1b2-1111-4222-8333-abcdefabcdef',
    '\t\t- Teilnehmer',
  ].join('\n');
  it('takes the children, or the block with them', () => {
    const blocks = parseBlocks(text);
    const tag = blocks.find(b => b.properties.template === 'Tag');
    expect(templateLines(text, tag, '  ')).toEqual([
      '  - ## Plan',
      '  \t- TODO <% today %>',
      '    zweite Zeile',
      '  - Notizen',
    ]);
    const meeting = blocks.find(b => b.properties.template === 'Meeting');
    expect(templateLines(text, meeting, '')).toEqual([
      '- Meeting',
      '\t- Teilnehmer',
    ]);
  });
});

describe('outliner', () => {
  const doc = (text: string) => text.split('\n');
  const run = (
    edit: ReturnType<typeof shiftBlocks>,
    lines: string[]
  ): [string, number, number] | null => {
    if (!edit) {
      return null;
    }
    const out = [...lines];
    out.splice(edit.start, edit.end - edit.start + 1, ...edit.lines);
    return [out.join('\n'), edit.cursor.line, edit.cursor.character];
  };
  const page = doc(
    'tags:: x\n\n- a\n- b\n  more\n\t- b1\n\t\t- b11\n- c\n\t- c1\n\t- c2'
  );
  const at = (line: number, character = 3) => ({ line, character });

  it('indents a block with its children below the sibling before it', () => {
    expect(run(shiftBlocks(page, 3, 3, 1, at(3)), page)).toEqual([
      'tags:: x\n\n- a\n\t- b\n\t  more\n\t\t- b1\n\t\t\t- b11\n- c\n\t- c1\n\t- c2',
      3,
      4,
    ]);
    // The first block has no sibling before it, the first child neither
    expect(shiftBlocks(page, 2, 2, 1, at(2))).toBeNull();
    expect(shiftBlocks(page, 8, 8, 1, at(8))).toBeNull();
  });

  it('outdents a block, so that later siblings become its children', () => {
    expect(run(shiftBlocks(page, 8, 8, -1, at(8)), page)).toEqual([
      'tags:: x\n\n- a\n- b\n  more\n\t- b1\n\t\t- b11\n- c\n- c1\n\t- c2',
      8,
      2,
    ]);
    expect(shiftBlocks(page, 2, 2, -1, at(2))).toBeNull();
  });

  it('shifts several selected blocks at once', () => {
    const both = run(shiftBlocks(page, 3, 7, 1, at(7)), page);
    expect(both[0].split('\n').slice(2, 5)).toEqual([
      '- a',
      '\t- b',
      '\t  more',
    ]);
    expect(both[0].split('\n')[7]).toEqual('\t- c');
    const out = run(shiftBlocks(page, 8, 9, -1, at(9)), page);
    expect(out[0].split('\n').slice(-2)).toEqual(['- c1', '- c2']);
  });

  it('moves a block with its children past its siblings', () => {
    expect(run(moveBlock(page, 7, 7, -1, at(7)), page)).toEqual([
      'tags:: x\n\n- a\n- c\n\t- c1\n\t- c2\n- b\n  more\n\t- b1\n\t\t- b11',
      3,
      3,
    ]);
    expect(run(moveBlock(page, 2, 2, 1, at(2)), page)).toEqual([
      'tags:: x\n\n- b\n  more\n\t- b1\n\t\t- b11\n- a\n- c\n\t- c1\n\t- c2',
      6,
      3,
    ]);
    // Not past the page properties, nor past the last sibling
    expect(moveBlock(page, 2, 2, -1, at(2))).toBeNull();
    expect(moveBlock(page, 9, 9, 1, at(9))).toBeNull();
  });

  it('starts, splits and leaves blocks with Enter', () => {
    const lines = doc(
      '- eins zwei\n- DONE drei\n\t- kind\n- ```\n  code\n  ```'
    );
    expect(run(enterInBlock(lines, at(0, 11)), lines)[0]).toEqual(
      '- eins zwei\n- \n- DONE drei\n\t- kind\n- ```\n  code\n  ```'
    );
    expect(run(enterInBlock(lines, at(0, 6)), lines)).toEqual([
      '- eins\n- zwei\n- DONE drei\n\t- kind\n- ```\n  code\n  ```',
      1,
      2,
    ]);
    // A block with children gets a first child
    expect(run(enterInBlock(lines, at(1, 11)), lines)).toEqual([
      '- eins zwei\n- DONE drei\n\t- \n\t- kind\n- ```\n  code\n  ```',
      2,
      3,
    ]);
    // At the start of a block, a new one goes above
    expect(run(enterInBlock(lines, at(0, 2)), lines)).toEqual([
      '- \n- eins zwei\n- DONE drei\n\t- kind\n- ```\n  code\n  ```',
      1,
      2,
    ]);
    expect(enterInBlock(lines, at(4, 6))).toBeNull();
    const empty = doc('- a\n\t- ');
    expect(run(enterInBlock(empty, at(1, 3)), empty)).toEqual([
      '- a\n- ',
      1,
      2,
    ]);
    const prop = doc('- a\n  collapsed:: true');
    expect(enterInBlock(prop, at(1, 20))).toBeNull();
  });

  it('breaks a line within a block, and removes empty blocks', () => {
    const lines = doc('\t- eins zwei');
    expect(run(softBreak(lines, at(0, 7)), lines)).toEqual([
      '\t- eins\n\t  zwei',
      1,
      3,
    ]);
    const empty = doc('- a\n\t- ');
    expect(run(backspaceInBlock(empty, at(1, 3)), empty)).toEqual([
      '- a',
      0,
      3,
    ]);
    expect(backspaceInBlock(doc('- a\n- b'), at(1, 2))).toBeNull();
  });

  it('indents with what the page uses', () => {
    expect(indentUnit(doc('- a\n  - b'))).toEqual('  ');
    expect(indentUnit(doc('- a'))).toEqual('\t');
  });
});

describe('fuzzy search', () => {
  const rank = (query: string, names: string[]) =>
    names
      .map(n => [n, fuzzyScore(query, n)] as const)
      .filter(([, s]) => s !== null)
      .sort((a, b) => b[1] - a[1])
      .map(([n]) => n);
  const names = [
    'Projekt/Alpha',
    'Alpha',
    'Alphabet',
    'Kalpha',
    'Prozess/Planung',
    'Überblick Alpha-Projekt',
  ];
  it('ranks whole, leading and word matches first', () => {
    expect(rank('alpha', names)).toEqual([
      'Alpha',
      'Alphabet',
      'Projekt/Alpha',
      'Überblick Alpha-Projekt',
      'Kalpha',
    ]);
  });
  it('finds letters in order, words in any order, without accents', () => {
    expect(rank('prj alp', names)[0]).toEqual('Projekt/Alpha');
    expect(rank('alpha projekt', names)).toEqual([
      'Projekt/Alpha',
      'Überblick Alpha-Projekt',
    ]);
    expect(rank('uberbl', names)).toEqual(['Überblick Alpha-Projekt']);
    expect(rank('ppl', names)).toEqual(['Prozess/Planung']);
    expect(fuzzyScore('xyz', 'Alpha')).toBeNull();
  });
});

describe('live preview', () => {
  const show = (line: string) =>
    previewSpans(line).map(s => `${s.kind}:${line.slice(s.start, s.end)}`);
  it('hides marks and styles what they mark', () => {
    expect(
      show('- **fett** und *schräg* mit [[Seite]] #tag #[[Lang Tag]]')
    ).toEqual([
      'bullet:-',
      'hide:**',
      'bold:fett',
      'hide:**',
      'hide:*',
      'italic:schräg',
      'hide:*',
      'hide:[[',
      'link:Seite',
      'hide:]]',
      'tag:#tag',
      'hide:#[[',
      'tag:Lang Tag',
      'hide:]]',
    ]);
  });
  it('handles headings, links, highlights and properties', () => {
    expect(show('\t- ## Titel ==wichtig==')).toEqual([
      'bullet:-',
      'hide:## ',
      'heading:Titel ==wichtig==',
      'hide:==',
      'highlight:wichtig',
      'hide:==',
    ]);
    expect(show('  [Docs](https://x.org) ~~alt~~')).toEqual([
      'hide:[',
      'link:Docs',
      'hide:](https://x.org)',
      'hide:~~',
      'strike:alt',
      'hide:~~',
    ]);
    expect(show('  status:: offen')).toEqual(['property:status::']);
  });
  it('leaves code and lone marks alone', () => {
    expect(show('- `**nicht** [[fett]]` a * b snake_case_name 2*3*4')).toEqual([
      'bullet:-',
      'hide:`',
      'code:**nicht** [[fett]]',
      'hide:`',
    ]);
  });
});
