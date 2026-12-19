import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { vi } from 'vitest';
import { Foam } from '@foam/core';
import { activate } from '../extension';
import { createDailyNoteIfNotExists } from '../vscode/features/daily-notes/daily-note-service';
import { NavigationProvider } from '../vscode/features/navigation/navigation-provider';
import { fromVsCodeUri, toVsCodeUri } from '../vscode/utils/vsc-utils';
import {
  createMockExtensionContext,
  initializeWorkspace,
} from '../test/vscode-mock';
import { getLogseqGraph, setLogseqGraph } from './active-graph';
import { AgendaProvider } from './agenda-view';
import { BlockIndex } from './block-index';
import { CalendarViewProvider, calendarModel } from './calendar-view';
import { NamespaceProvider, buildNamespaceTree } from './namespace-view';
import { Pomodoro } from './pomodoro';
import { indentOrOutdent } from './outliner-keys';
import { previewRanges, rawLines } from './live-preview';
import { AllPagesProvider, ReferencesProvider, ago } from './page-views';
import { insertTemplate, listTemplates } from './templates';
import { setPlanningAt } from './planning';
import {
  BlockRefCompletionProvider,
  BlockRefDefinitionProvider,
  BlockRefHoverProvider,
  blockRefDecorations,
  copyBlockRef,
} from './block-refs';
import { linkedReferences } from './page-views';

const FILES = {
  'logseq/config.edn':
    '{:journal/page-title-format "yyyy-MM-dd EEEE"\n :default-templates {:journals "Tag"}}',
  'pages/templates.md': [
    '- Tag',
    '  template:: Tag',
    '  template-including-parent:: false',
    '\t- ## Plan für <% current page %>',
    '\t- Gestern: <% yesterday %>',
    '- Meeting',
    '  template:: Meeting',
    '\t- Teilnehmer',
    '\t- Seite: <% current page %>',
  ].join('\n'),
  'pages/Projekt.md': 'tags:: [[Long Tag]], kurz\n\n- Übersicht',
  'pages/Projekt___Alpha.md': '- TODO Konzept\n  DEADLINE: <2026-12-10 Thu>',
  'pages/Projekt___Alpha___Notizen.md': '- x',
  'pages/Bereich___Gesundheit.md': '- x',
  'pages/Einzeln.md': '- x',
  'journals/2026_12_17.md':
    '- TODO Anruf\n  SCHEDULED: <2026-12-18 Fri 14:30>\n- DONE Alt\n  SCHEDULED: <2026-12-18 Fri>',
};

describe('plugin features in a Logseq graph', () => {
  let root: string;
  let foam: Foam;
  let before: readonly vscode.WorkspaceFolder[];
  let scratch = 0;
  const uri = (file: string) =>
    fromVsCodeUri(vscode.Uri.file(path.join(root, ...file.split('/'))));
  const write = (file: string, text: string) => {
    const target = path.join(root, ...file.split('/'));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  };
  const remove = (...files: string[]) =>
    files.forEach(file => {
      fs.rmSync(path.join(root, ...file.split('/')));
      foam.workspace.delete(uri(file));
    });
  const edit = async (text: string, line: number) => {
    const file = `pages/scratch-${scratch++}.md`;
    write(file, text);
    await foam.workspace.fetchAndSet(uri(file));
    const editor = await vscode.window.showTextDocument(
      await vscode.workspace.openTextDocument(toVsCodeUri(uri(file)))
    );
    const end = editor.document.lineAt(line).range.end;
    editor.selection = new vscode.Selection(end, end);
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
      vscode.commands.registerCommand(name, () => undefined);
    }
    foam = (await activate(createMockExtensionContext() as any)).foam;
  });

  afterAll(() => {
    foam?.dispose();
    setLogseqGraph(undefined);
    initializeWorkspace(before[0].uri.fsPath);
    fs.rmSync(root, { recursive: true });
  });

  it('lists open SCHEDULED and DEADLINE blocks by day', async () => {
    const index = new BlockIndex(foam, getLogseqGraph());
    const provider = new AgendaProvider(
      index,
      getLogseqGraph(),
      () => new Date(2026, 11, 18, 8)
    );
    const groups = await provider.getChildren();
    const shown = await Promise.all(
      groups.map(async g => [
        provider.getTreeItem(g).label,
        ...(
          await provider.getChildren(g)
        ).map(e => {
          const item = provider.getTreeItem(e);
          return `${item.label} | ${item.description}`;
        }),
      ])
    );
    expect(shown).toEqual([
      ['Overdue', 'TODO Konzept | deadline · Projekt/Alpha'],
      ['Today · 2026-12-18 Friday', 'TODO Anruf | 14:30 · 2026-12-17 Thursday'],
    ]);
    index.dispose();
  });

  it('shows a month with the days that have journals', () => {
    const model = calendarModel(
      2026,
      11,
      0,
      new Set(['2026-12-17']),
      new Date(2026, 11, 18)
    );
    expect(model.title).toEqual('December 2026');
    expect(model.weekdays[0]).toEqual('Mo');
    const days = model.weeks.flat();
    expect(days.find(d => d.iso === '2026-12-17').hasJournal).toBe(true);
    expect(days.find(d => d.iso === '2026-12-18').isToday).toBe(true);
    expect(days[0]).toMatchObject({ iso: '2026-11-30', inMonth: false });
  });

  it('opens or creates a journal from the calendar, with the template', async () => {
    const opened: Date[] = [];
    const provider = new CalendarViewProvider(
      foam,
      getLogseqGraph(),
      async d => {
        opened.push(d);
      }
    );
    await provider.onMessage({ type: 'open', iso: '2026-12-24' });
    expect(opened).toEqual([new Date(2026, 11, 24)]);

    await createDailyNoteIfNotExists(new Date(2026, 11, 24), foam);
    expect(
      fs.readFileSync(path.join(root, 'journals', '2026_12_24.md'), 'utf8')
    ).toEqual(
      '- ## Plan für [[2026-12-24 Thursday]]\n- Gestern: [[' +
        getLogseqGraph().journalTitle(
          new Date(
            new Date().getFullYear(),
            new Date().getMonth(),
            new Date().getDate() - 1
          )
        ) +
        ']]'
    );
  });

  it('inserts templates into an empty block or below the current one', async () => {
    const index = new BlockIndex(foam, getLogseqGraph());
    const templates = await listTemplates(index);
    expect(templates.map(t => t.name)).toEqual(['Meeting', 'Tag']);
    const meeting = templates[0];

    const empty = await edit('- Eins\n\t- ', 1);
    await insertTemplate(empty, foam, getLogseqGraph(), meeting);
    const page = getLogseqGraph().pageNameFromUri(
      fromVsCodeUri(empty.document.uri)
    );
    expect(empty.document.getText()).toEqual(
      `- Eins\n\t- Meeting\n\t\t- Teilnehmer\n\t\t- Seite: [[${page}]]`
    );

    const below = await edit('- Eins\n\t- Kind\n- Zwei', 0);
    await insertTemplate(below, foam, getLogseqGraph(), meeting);
    expect(below.document.getText().split('\n').slice(0, 5)).toEqual([
      '- Eins',
      '\t- Kind',
      '- Meeting',
      '\t- Teilnehmer',
      expect.stringMatching(/^\t- Seite: \[\[/),
    ]);
    expect(below.selection.active.line).toEqual(4);
    index.dispose();
  });

  it('sets and removes SCHEDULED and DEADLINE on the block at the cursor', async () => {
    const editor = await edit('- TODO Kaufen\n\t- TODO Brot', 1);
    await setPlanningAt(editor, 'SCHEDULED', { date: new Date(2026, 11, 24) });
    expect(editor.document.getText()).toEqual(
      '- TODO Kaufen\n\t- TODO Brot\n\t  SCHEDULED: <2026-12-24 Thu>'
    );
    await setPlanningAt(editor, 'SCHEDULED', null);
    expect(editor.document.getText()).toEqual('- TODO Kaufen\n\t- TODO Brot');
  });

  it('follows ((id)) references to their block', async () => {
    const id = '6579a1b2-0c3d-4e5f-8a9b-0123456789ab';
    write('pages/Ziel.md', `- Wichtig\n  id:: ${id}\n\t- Detail`);
    write('pages/Quelle.md', `- siehe ((${id})) hier`);
    await foam.workspace.fetchAndSet(uri('pages/Ziel.md'));
    await foam.workspace.fetchAndSet(uri('pages/Quelle.md'));
    const index = new BlockIndex(foam, getLogseqGraph());
    const pages = await index.getPages();
    const source = await vscode.workspace.openTextDocument(
      toVsCodeUri(uri('pages/Quelle.md'))
    );
    const on = new vscode.Position(0, 12);

    const hover = await new BlockRefHoverProvider(index).provideHover(
      source,
      on
    );
    expect((hover.contents[0] as vscode.MarkdownString).value).toContain(
      '- Wichtig\n\t- Detail'
    );
    const target = new BlockRefDefinitionProvider(index).provideDefinition(
      source,
      on
    ) as vscode.Location;
    expect(fromVsCodeUri(target.uri).path).toEqual(uri('pages/Ziel.md').path);
    expect(target.range.start.line).toEqual(0);
    expect(
      new BlockRefHoverProvider(index).provideHover(
        source,
        new vscode.Position(0, 2)
      )
    ).toBeUndefined();

    const ziel = pages.find(p => p.name === 'Ziel');
    const refs = linkedReferences(pages, ziel, k => k);
    expect(refs.map(g => g.page.name)).toEqual(['Quelle']);

    const decorations = blockRefDecorations(
      index,
      [
        `- siehe ((${id})) hier`,
        `- ((${'0'.repeat(8)}-0000-4000-8000-${'0'.repeat(12)}))`,
      ],
      [new vscode.Range(0, 8, 0, 48), new vscode.Range(1, 2, 1, 42)]
    );
    expect(decorations.map(d => d.renderOptions.before.contentText)).toEqual([
      'Wichtig',
      'Unknown block',
    ]);
    index.dispose();
    remove('pages/Ziel.md', 'pages/Quelle.md');
  });

  it('completes (( with blocks and gives the picked one an ID', async () => {
    write('pages/Ohne.md', '- Einkaufsliste schreiben\n- Anderes');
    await foam.workspace.fetchAndSet(uri('pages/Ohne.md'));
    const index = new BlockIndex(foam, getLogseqGraph());
    const editor = await edit('- Notiz ((Einkauf', 0);
    const list = await new BlockRefCompletionProvider(
      index
    ).provideCompletionItems(editor.document, editor.selection.active);
    const item = list.items.find(i => i.label === 'Einkaufsliste schreiben');
    expect(item.detail).toEqual('Ohne');
    const id = (item.insertText as string).replace('))', '');
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    await vscode.commands.executeCommand(
      item.command.command,
      ...item.command.arguments
    );
    expect(
      fs.readFileSync(path.join(root, 'pages', 'Ohne.md'), 'utf8')
    ).toEqual(`- Einkaufsliste schreiben\n  id:: ${id}\n- Anderes`);
    index.dispose();
    remove('pages/Ohne.md');
  });

  it('copies a reference to the block at the cursor', async () => {
    const editor = await edit('- Eins\n- Zwei', 1);
    await copyBlockRef(editor);
    const text = editor.document.getText();
    const id = /id:: (\S+)/.exec(text)[1];
    expect(text).toEqual(`- Eins\n- Zwei\n  id:: ${id}`);
    expect(await vscode.env.clipboard.readText()).toEqual(`((${id}))`);
    await copyBlockRef(editor);
    expect(editor.document.getText()).toEqual(text);
  });

  it('builds the namespace tree, leaving single pages out', () => {
    const provider = new NamespaceProvider(foam, getLogseqGraph());
    const outline = (nodes: any[]): any[] =>
      nodes.map(n =>
        n.children.length ? [n.label, outline(n.children)] : n.label
      );
    expect(outline(provider.getChildren())).toEqual([
      ['Bereich', ['Gesundheit']],
      ['Projekt', [['Alpha', ['Notizen']]]],
    ]);
    const bereich = provider.getChildren()[0];
    expect(bereich.uri).toBeUndefined();
    expect(provider.getTreeItem(bereich).command.arguments).toEqual([
      'Bereich',
    ]);
    const notes = provider.nodeFor(uri('pages/Projekt___Alpha___Notizen.md'));
    expect(provider.getParent(notes).name).toEqual('Projekt/Alpha');
  });

  it('matches namespaces without regard to case', () => {
    const tree = buildNamespaceTree([
      { name: 'A/b', uri: uri('pages/1.md') },
      { name: 'a/C', uri: uri('pages/2.md') },
      { name: 'a', uri: uri('pages/3.md') },
    ]);
    expect(tree).toHaveLength(1);
    expect(tree[0].children.map(c => c.label)).toEqual(['b', 'C']);
  });

  it('lists tags:: entries as tags, and links them to their pages', async () => {
    const tags = [...foam.tags.tags.keys()];
    expect(tags).toEqual(expect.arrayContaining(['Long Tag', 'kurz']));
    const document = await vscode.workspace.openTextDocument(
      toVsCodeUri(uri('pages/Projekt.md'))
    );
    const links = await new NavigationProvider(
      foam.workspace,
      foam.graph,
      foam.services.parser,
      foam.tags
    ).provideDocumentLinks(document);
    // Both open or create their page, not the tag explorer
    expect(links.map(l => document.getText(l.range))).toEqual([
      'Long Tag',
      'kurz',
    ]);
  });

  it('counts pomodoro rounds and pauses', async () => {
    let now = 0;
    const pomodoro = new Pomodoro(() => now);
    expect(pomodoro.item.text).toEqual('$(clock)');
    pomodoro.toggle();
    now = 60_000;
    pomodoro.tick();
    expect(pomodoro.item.text).toEqual('$(clock) 24:00');
    pomodoro.toggle();
    now = 10 * 60_000;
    pomodoro.tick();
    expect(pomodoro.item.text).toEqual('$(debug-pause) 24:00');
    pomodoro.toggle();
    now += 24 * 60_000;
    const shown = vi.spyOn(vscode.window, 'showInformationMessage');
    await pomodoro.tick();
    expect(shown).toHaveBeenCalledWith(
      'Pomodoro done. Time for a break.',
      'Start break'
    );
    expect(pomodoro.phase).toEqual('idle');
    shown.mockResolvedValueOnce('Start next round' as any);
    pomodoro.start('break');
    expect(pomodoro.item.text).toEqual('$(coffee) 5:00');
    now += 5 * 60_000;
    await pomodoro.tick();
    expect(pomodoro.phase).toEqual('work');
    pomodoro.dispose();
    shown.mockRestore();
  });

  it('runs outliner keys in the editor, and the usual key elsewhere', async () => {
    const editor = await edit('- a\n- b\n\t- b1\n- c', 1);
    await indentOrOutdent(editor, 1);
    expect(editor.document.getText()).toEqual('- a\n\t- b\n\t\t- b1\n- c');
    expect(editor.selection.active).toMatchObject({ line: 1, character: 4 });
    await indentOrOutdent(editor, -1);
    expect(editor.document.getText()).toEqual('- a\n- b\n\t- b1\n- c');
    await vscode.commands.executeCommand('logseq.outliner.move-down');
    expect(editor.document.getText()).toEqual('- a\n- c\n- b\n\t- b1');
    expect(editor.selection.active.line).toEqual(2);
    await vscode.commands.executeCommand('logseq.outliner.enter');
    expect(editor.document.getText()).toEqual('- a\n- c\n- b\n\t- \n\t- b1');
    const typed: string[] = [];
    const fallback = vscode.commands.registerCommand('default:type', a => {
      typed.push(a.text);
    });
    const fence = await edit('- ```\n  code\n  ```', 1);
    await vscode.commands.executeCommand('logseq.outliner.enter');
    expect(typed).toEqual(['\n']);
    expect(fence.document.getText()).toEqual('- ```\n  code\n  ```');
    fallback.dispose();
  });

  it('shows the block being edited as written, the rest as a preview', () => {
    const lines = [
      '- **fett** [[Seite]]',
      '  weiter **mehr**',
      '- `x`',
      '- ```',
      '  **code**',
      '  ```',
    ];
    const raw = rawLines(lines, [new vscode.Selection(1, 2, 1, 2)]);
    expect([...raw]).toEqual([0, 1]);
    const ranges = previewRanges(lines, raw);
    const at = (kind: string) =>
      (ranges.get(kind as any) ?? []).map(
        r => `${r.start.line}:${r.start.character}`
      );
    expect(at('bold')).toEqual([]);
    expect(at('code')).toEqual(['2:3']);
    expect(at('bullet')).toEqual(['2:0', '3:0']);
  });

  it('lists all pages with references, sorted and filtered', async () => {
    const state = new Map<string, any>();
    const memento = {
      get: (k: string) => state.get(k),
      update: async (k: string, v: any) => void state.set(k, v),
    } as any;
    const provider = new AllPagesProvider(foam, getLogseqGraph(), memento);
    const names = async () => (await provider.getChildren()).map(e => e.name);
    expect((await names()).slice(0, 3)).toEqual([
      'Bereich/Gesundheit',
      'Einzeln',
      'Projekt',
    ]);
    expect(await names()).not.toContain('2026-12-17 Thursday');
    provider.journals = true;
    expect(await names()).toContain('2026-12-17 Thursday');
    provider.setSort('references');
    const refs = (await provider.getChildren()).map(e => e.references);
    expect(refs).toEqual([...refs].sort((a, b) => b - a));
    provider.orphansOnly = true;
    expect((await provider.getChildren()).every(e => e.references === 0)).toBe(
      true
    );
    expect(await names()).toContain('Einzeln');
    const item = provider.getTreeItem((await provider.getChildren())[0]);
    expect(item.description).toMatch(/^0 refs · /);
    expect(ago(Date.now() - 3 * 86400000)).toEqual('3 d ago');
  });

  it('shows linked references with their context', async () => {
    write(
      'pages/Bezug.md',
      '- Woche\n\t- Treffen zu [[Einzeln]]\n\t\t- Detail\n\t\t\t- auch #Einzeln\n- nichts'
    );
    await foam.workspace.fetchAndSet(uri('pages/Bezug.md'));
    const index = new BlockIndex(foam, getLogseqGraph());
    const provider = new ReferencesProvider(index, foam, getLogseqGraph());
    provider.show(uri('pages/Einzeln.md'));
    const [group] = await provider.getChildren();
    expect(provider.getTreeItem(group).label).toEqual('Bezug');
    const [block] = await provider.getChildren(group);
    const item = provider.getTreeItem(block);
    expect([item.label, item.description]).toEqual([
      'Treffen zu [[Einzeln]]',
      'Woche',
    ]);
    const [child] = await provider.getChildren(block);
    expect(provider.getTreeItem(child).label).toEqual('Detail');
    expect(provider.total).toEqual(1);
    index.dispose();
  });
});
