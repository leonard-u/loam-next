import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { Foam, parseBlocks, runQuery } from '@foam/core';
import { activate } from '../extension';
import { createNote } from '../vscode/features/notes/create-note';
import { createDailyNoteIfNotExists } from '../vscode/features/daily-notes/daily-note-service';
import { WikilinkCompletionProvider } from '../vscode/features/navigation/link-completion';
import { NavigationProvider } from '../vscode/features/navigation/navigation-provider';
import { NoteRenameProvider } from '../vscode/features/editing/note-rename-provider';
import { fromVsCodeUri, toVsCodeUri } from '../vscode/utils/vsc-utils';
import {
  createMockExtensionContext,
  initializeWorkspace,
} from '../test/vscode-mock';
import { getLogseqGraph, setLogseqGraph } from './active-graph';
import { BlockIndex } from './block-index';
import { adjacentJournal } from './journal';
import { foldCollapsed, setMarkers, toggleCollapsed } from './outline';
import { QueryLensProvider } from './queries';
import { searchItems, taskItems } from './search';
import { formatTableAtCursor, moveCell } from './tables';
import { insertTimestamp } from './timestamp';

const FILES = {
  'logseq/config.edn': '{:journal/page-title-format "yyyy-MM-dd EEEE"}',
  'logseq/bak/pages/Alt.md': '- [[Projekt/Alpha]]',
  'pages/Projekt___Alpha.md':
    'alias:: Alpha\n\n- TODO [#A] Konzept schreiben\n  collapsed:: true\n\t- Entwurf\n- DONE Start',
  'pages/Projekt___Alpha___Notizen.md': '- tief',
  'pages/C%23.md': '- Sprache',
  'pages/Index.md':
    '- [[Projekt/Alpha/Notizen]] [[Alpha]] #Alpha [[C#]]\n- [[Neu/Seite]] #Offen\n- {{query (task TODO DOING)}}\n- {{query (foo bar)}}',
  'journals/2026_12_14.md': '- DOING Überarbeiten',
  'journals/2026_12_16.md': '- WAITING Antwort\n- x\n- NOW Prüfen',
};

describe('a Logseq graph', () => {
  let root: string;
  let scratch = 0;
  let foam: Foam;
  let before: readonly vscode.WorkspaceFolder[];
  const executed: Array<[string, ...any[]]> = [];
  const uri = (file: string) =>
    fromVsCodeUri(vscode.Uri.file(path.join(root, ...file.split('/'))));
  const open = async (file: string) =>
    vscode.window.showTextDocument(
      await vscode.workspace.openTextDocument(toVsCodeUri(uri(file)))
    );
  const write = (file: string, text: string) => {
    const target = path.join(root, ...file.split('/'));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  };
  const edit = async (text: string, line: number, character = 0) => {
    // A new file each time, as documents stay open
    const file = `scratch-${scratch++}.md`;
    write(file, text);
    const document = await vscode.workspace.openTextDocument(
      vscode.Uri.file(path.join(root, file))
    );
    const editor = await vscode.window.showTextDocument(document);
    editor.selection = new vscode.Selection(line, character, line, character);
    return editor;
  };

  beforeAll(async () => {
    before = vscode.workspace.workspaceFolders;
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'graph-'));
    for (const [file, text] of Object.entries(FILES)) {
      write(file, text);
    }
    initializeWorkspace(root);
    for (const name of [
      'setContext',
      'editor.fold',
      'editor.unfold',
      'markdown.preview.refresh',
    ]) {
      vscode.commands.registerCommand(name, (...args) => {
        executed.push([name, ...args]);
      });
    }
    const result = await activate(createMockExtensionContext() as any);
    foam = result.foam;
  });

  afterAll(() => {
    foam?.dispose();
    setLogseqGraph(undefined);
    initializeWorkspace(before[0].uri.fsPath);
    fs.rmSync(root, { recursive: true });
  });

  beforeEach(() => {
    executed.length = 0;
  });

  it('starts, reads the config and leaves Logseq’s own files out', () => {
    expect(getLogseqGraph().config.journalTitleFormat).toEqual(
      'yyyy-MM-dd EEEE'
    );
    const titles = foam.workspace.list().map(r => r.title);
    expect(titles.sort()).toEqual([
      '2026-12-14 Monday',
      '2026-12-16 Wednesday',
      'C#',
      'Index',
      'Projekt/Alpha',
      'Projekt/Alpha/Notizen',
    ]);
  });

  it('links pages, aliases and tags', async () => {
    const targets = foam.graph
      .getLinks(uri('pages/Index.md'))
      .map(c => (c.target.isPlaceholder() ? '?' : '') + c.target.getBasename());
    expect(targets.sort()).toEqual([
      '?Offen',
      '?Seite',
      'C%23.md',
      'Projekt___Alpha.md',
      'Projekt___Alpha.md',
      'Projekt___Alpha___Notizen.md',
    ]);

    const { document } = await open('pages/Index.md');
    const provider = new NavigationProvider(
      foam.workspace,
      foam.graph,
      foam.services.parser,
      foam.tags
    );
    const column = document.lineAt(0).text.indexOf('#Alpha') + 2;
    const [definition] = await provider.provideDefinition(
      document,
      new vscode.Position(0, column)
    );
    expect(definition.targetUri.path).toMatch(/Projekt___Alpha\.md$/);
    const references = (await provider.provideReferences(
      document,
      new vscode.Position(0, column)
    )) as vscode.Location[];
    expect(references).toHaveLength(2);
    const links = await provider.provideDocumentLinks(document);
    expect(links.map(l => [l.tooltip, document.getText(l.range)])).toEqual([
      ["Create note for 'Neu/Seite'", 'Neu/Seite'],
      ["Create note for 'Offen'", '#Offen'],
    ]);
  });

  it('completes with page names and bare aliases', async () => {
    const editor = await edit('- [[', 0, 4);
    const provider = new WikilinkCompletionProvider(foam.workspace, foam.graph);
    const list = await provider.provideCompletionItems(
      editor.document,
      editor.selection.active
    );
    const texts = list.items.map(i => i.insertText);
    expect(texts).toEqual(
      expect.arrayContaining([
        'Projekt/Alpha/Notizen',
        'Alpha',
        '2026-12-16 Wednesday',
        'Neu/Seite',
      ])
    );
    expect(texts.filter(t => String(t).includes('|'))).toEqual([]);
  });

  it('creates missing pages and journals where Logseq expects them', async () => {
    const link = foam.workspace
      .find(uri('pages/Index.md'))
      .links.find(l => l.rawText === '[[Neu/Seite]]');
    const source = {
      uri: uri('pages/Index.md'),
      range: link.range,
      data: link,
    };
    await createNote(
      { notePath: 'Neu/Seite.md', sourceLink: source } as any,
      foam
    );
    expect(
      fs.readFileSync(path.join(root, 'pages', 'Neu___Seite.md'), 'utf8')
    ).toEqual('- ');
    expect(fs.existsSync(path.join(root, 'Neu'))).toBe(false);

    await createDailyNoteIfNotExists(new Date(2026, 11, 17), foam);
    const journal = path.join(root, 'journals', '2026_12_17.md');
    expect(fs.readFileSync(journal, 'utf8')).toEqual('- ');
    fs.writeFileSync(journal, '- mine');
    await createDailyNoteIfNotExists(new Date(2026, 11, 17), foam);
    expect(fs.readFileSync(journal, 'utf8')).toEqual('- mine');
  });

  it('goes to neighbouring journals, skipping days without one', () => {
    const from = new Date(2026, 11, 15);
    const at = (direction: -1 | 1) =>
      adjacentJournal(foam, getLogseqGraph(), from, direction)?.getBasename();
    expect([at(-1), at(1)]).toEqual(['2026_12_14.md', '2026_12_16.md']);
  });

  it('offers page renames on links, not on aliases', async () => {
    const { document } = await open('pages/Index.md');
    const provider = new NoteRenameProvider(foam);
    const onPage = new vscode.Position(0, 6);
    expect(
      (await provider.prepareRename(document, onPage, null)).placeholder
    ).toEqual('Projekt/Alpha/Notizen');
    const onAlias = new vscode.Position(0, 32);
    await expect(
      provider.prepareRename(document, onAlias, null)
    ).rejects.toThrow();
  });

  it('searches pages and blocks, and lists open tasks', async () => {
    const index = new BlockIndex(foam, getLogseqGraph());
    const pages = await index.getPages();
    const labels = (query: string) =>
      searchItems(pages, query)
        .filter(i => i.uri)
        .map(i => [i.label, i.description, i.line]);
    expect(labels('uberarb')).toEqual([
      ['DOING Überarbeiten', '2026-12-14 Monday', 0],
    ]);
    expect(labels('alpha')[0][0]).toEqual('$(file) Projekt/Alpha');
    expect(labels('schreiben konzept')).toEqual([
      ['TODO [#A] Konzept schreiben', 'Projekt/Alpha', 2],
    ]);
    // Fuzzy page names, aliases, a new page, and context for blocks
    const all = searchItems(pages, 'prj alp');
    expect(all[0]).toMatchObject({ create: 'prj alp' });
    expect(all.filter(i => i.uri)[0].label).toEqual('$(file) Projekt/Alpha');
    expect(searchItems(pages, 'Alpha')[0].label).toEqual('Pages');
    expect(searchItems(pages, 'Alpha')[1].description).toEqual('alias: alpha');
    expect(searchItems(pages, 'entwurf').find(i => i.uri).detail).toEqual(
      'TODO [#A] Konzept schreiben'
    );
    const recent = searchItems(pages, '', [uri('pages/C%23.md')]);
    expect(recent.map(i => i.label)).toEqual(['Recent', '$(file) C#']);
    expect(taskItems(pages).map(i => i.label)).toEqual([
      'DOING',
      'DOING Überarbeiten',
      'NOW',
      'NOW Prüfen',
      'TODO',
      'TODO [#A] Konzept schreiben',
      'WAITING',
      'WAITING Antwort',
    ]);
    index.dispose();
  });

  it('counts query results', async () => {
    const index = new BlockIndex(foam, getLogseqGraph());
    const { document } = await open('pages/Index.md');
    const lenses = await new QueryLensProvider(index).provideCodeLenses(
      document
    );
    expect(lenses.map(l => l.command.title)).toEqual([
      '$(search) 2 results',
      'Query not run: (foo …) is not supported',
    ]);
    const [, , locations] = lenses[0].command.arguments;
    expect(
      locations.map(l => [path.basename(l.uri.fsPath), l.range.start.line])
    ).toEqual([
      ['2026_12_14.md', 0],
      ['Projekt___Alpha.md', 2],
    ]);
    index.dispose();
  });

  it('runs advanced queries, and says when it cannot', async () => {
    const index = new BlockIndex(foam, getLogseqGraph());
    const { document } = await edit(
      [
        '- #+BEGIN_QUERY',
        '  {:title "Offen"',
        '   :query [:find (pull ?b [*])',
        '           :where (task ?b #{"DOING" "NOW"})]}',
        '  #+END_QUERY',
        '- #+BEGIN_QUERY',
        '  {:query (task TODO) :result-transform (fn [r] r)}',
        '  #+END_QUERY',
      ].join('\n'),
      0
    );
    const lenses = await new QueryLensProvider(index).provideCodeLenses(
      document
    );
    expect(lenses.map(l => [l.range.start.line, l.command.title])).toEqual([
      [0, '$(search) 2 results'],
      [5, 'Query not run: :result-transform is not supported'],
    ]);
    index.dispose();
  });

  it('folds collapsed blocks on opening', async () => {
    const editor = await open('pages/Projekt___Alpha.md');
    executed.length = 0;
    await foldCollapsed(editor);
    expect(executed).toEqual([['editor.fold', { selectionLines: [2] }]]);
  });

  it('writes and removes collapsed::', async () => {
    const text = '- a\n\t- b\n\t  more\n\t\t- c\n- d';
    const editor = await edit(text, 2);
    await toggleCollapsed(editor);
    expect(editor.document.getText()).toEqual(
      '- a\n\t- b\n\t  collapsed:: true\n\t  more\n\t\t- c\n- d'
    );
    await toggleCollapsed(editor);
    expect(editor.document.getText()).toEqual(text);
    editor.selection = new vscode.Selection(4, 0, 4, 0);
    await toggleCollapsed(editor);
    expect(editor.document.getText()).toEqual(text);
  });

  it('changes task markers', async () => {
    const editor = await edit('- a\n  zweite Zeile\n- DOING b', 1);
    await setMarkers(editor, () => 'TODO');
    expect(editor.document.lineAt(0).text).toEqual('- TODO a');
    await setMarkers(editor, () => 'CANCELLED');
    expect(editor.document.lineAt(0).text).toEqual('- CANCELLED a');
    await setMarkers(editor, () => undefined);
    expect(editor.document.getText()).toEqual('- a\n  zweite Zeile\n- DOING b');
  });

  it('inserts the time and leaves the cursor behind it', async () => {
    const now = new Date(2026, 11, 16, 9, 5);
    const insert = async (text: string, character: number) => {
      const editor = await edit(text, 0, character);
      await insertTimestamp(editor, now);
      return [editor.document.getText(), editor.selection.active.character];
    };
    expect(await insert('- ', 2)).toEqual(['- **09:05** ', 12]);
    expect(await insert('-', 1)).toEqual(['- **09:05** ', 12]);
    expect(await insert('- Anruf', 2)).toEqual(['- **09:05** Anruf', 12]);
    expect(await insert('- um herum', 4)).toEqual(['- um**09:05** herum', 13]);
  });

  it('formats tables and moves between cells', async () => {
    const editor = await edit('- |A|Betrag|\n  |--|--:|\n  |x|5|', 2, 4);
    await formatTableAtCursor(editor);
    expect(editor.document.getText()).toEqual(
      '- | A   | Betrag |\n  | --- | -----: |\n  | x   |      5 |'
    );
    await moveCell(editor, 1);
    expect(editor.document.getText(editor.selection)).toEqual('5');
    await moveCell(editor, 1);
    expect(editor.document.lineCount).toEqual(4);
    expect(editor.selection.active.line).toEqual(3);
    await moveCell(editor, -1);
    expect(editor.document.getText(editor.selection)).toEqual('5');
  });

  it('rewrites the links to a page that is renamed, and nothing else', async () => {
    write('pages/Alt.md', 'alias:: Kurz\n\n- [[Projekt/Alpha]]');
    write(
      'pages/Zeigt.md',
      'tags:: Alt, x\n\n- [[Alt]] #Alt [[Kurz]] Alt [[Altes]]\n\t- `[[Alt]]` #[[Alt]]'
    );
    await foam.workspace.fetchAndSet(uri('pages/Alt.md'));
    await foam.workspace.fetchAndSet(uri('pages/Zeigt.md'));
    const { document } = await open('pages/Zeigt.md');
    const edit = await new NoteRenameProvider(foam).provideRenameEdits(
      document,
      new vscode.Position(2, 5),
      'Neu/Name hier',
      null
    );
    expect(await vscode.workspace.applyEdit(edit)).toBe(true);
    expect(fs.existsSync(path.join(root, 'pages', 'Neu___Name hier.md'))).toBe(
      true
    );
    const after = await vscode.workspace.openTextDocument(
      toVsCodeUri(uri('pages/Zeigt.md'))
    );
    expect(after.getText()).toEqual(
      'tags:: Neu/Name hier, x\n\n- [[Neu/Name hier]] #[[Neu/Name hier]] [[Kurz]] Alt [[Altes]]\n\t- `[[Alt]]` #[[Neu/Name hier]]'
    );
  });

  it('copes with a large graph', async () => {
    const started = Date.now();
    const pages = Array.from({ length: 5000 }, (_, i) => ({
      name: `Seite ${i}`,
      keys: new Set([`seite ${i}`]),
      journalDate: null,
      properties: {},
      uri: uri(`pages/Seite ${i}.md`),
      blocks: parseBlocks(
        Array.from(
          { length: 40 },
          (_x, j) => `${'\t'.repeat(j % 4)}- TODO Punkt ${j} [[Seite ${j}]]`
        ).join('\n')
      ),
    }));
    const parsed = Date.now();
    expect(searchItems(pages, 'punkt 39').length).toBeGreaterThan(100);
    const searched = Date.now();
    const index = new BlockIndex(foam, getLogseqGraph());
    runQuery('(and [[Seite 3]] (task TODO))', pages, index.queryContext());
    const queried = Date.now();
    console.log(
      `200,000 blocks: parse ${parsed - started}ms, search ${
        searched - parsed
      }ms, query ${queried - searched}ms`
    );
    index.dispose();
  });
});
