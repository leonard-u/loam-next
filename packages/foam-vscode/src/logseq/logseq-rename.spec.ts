/* @unit-ready */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { vi } from 'vitest';
import { Foam } from '@foam/core';
import { activate } from '../extension';
import { fromVsCodeUri } from '../vscode/utils/vsc-utils';
import { NoteRenameProvider } from '../vscode/features/editing/note-rename-provider';
import {
  createMockExtensionContext,
  initializeWorkspace,
} from '../test/vscode-mock';
import { getLogseqGraph, setLogseqGraph } from './active-graph';
import { mergeTexts, planRename, renamePage } from './rename';

describe('renaming pages in a Logseq graph', () => {
  let root: string;
  let foam: Foam;
  let before: readonly vscode.WorkspaceFolder[];
  const write = (file: string, text: string) => {
    const target = path.join(root, ...file.split('/'));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  };
  const read = (file: string) =>
    fs.readFileSync(path.join(root, ...file.split('/')), 'utf8');
  const exists = (file: string) =>
    fs.existsSync(path.join(root, ...file.split('/')));
  const reset = async (files: Record<string, string>) => {
    fs.rmSync(path.join(root, 'pages'), { recursive: true, force: true });
    for (const [file, text] of Object.entries(files)) {
      write(file, text);
    }
    for (const r of foam.workspace.list()) {
      foam.workspace.delete(r.uri);
    }
    for (const file of Object.keys(files)) {
      await foam.workspace.fetchAndSet(
        fromVsCodeUri(vscode.Uri.file(path.join(root, ...file.split('/'))))
      );
    }
    foam.graph.update();
  };
  const graph = () => getLogseqGraph();

  beforeAll(async () => {
    before = vscode.workspace.workspaceFolders;
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'graph-'));
    write('logseq/config.edn', '{}');
    write('pages/start.md', '- x');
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

  it('renames a namespace with the pages below it, and their links', async () => {
    await reset({
      'pages/A.md': '- a',
      'pages/A___B.md': '- b',
      'pages/A___B___C.md': '- c',
      'pages/AB.md': '- not in the namespace',
      'pages/Links1.md': '- [[A]] [[a/b]] #A/B/C [[AB]] [[A/B/C]]',
    });
    expect(
      planRename(foam, graph(), 'A', 'X/Y').children.map(c => c.to)
    ).toEqual(['X/Y/B', 'X/Y/B/C']);
    await renamePage(foam, graph(), 'A', 'X/Y');
    expect(
      ['X___Y', 'X___Y___B', 'X___Y___B___C', 'A', 'A___B'].map(f =>
        exists(`pages/${f}.md`)
      )
    ).toEqual([true, true, true, false, false]);
    expect(read('pages/Links1.md')).toEqual(
      '- [[X/Y]] [[X/Y/B]] #X/Y/B/C [[AB]] [[X/Y/B/C]]'
    );
  });

  it('renames the pages below a namespace that has no page itself', async () => {
    await reset({
      'pages/Ort___Berlin.md': '- b',
      'pages/Links2.md': '- [[Ort/Berlin]]',
    });
    expect(planRename(foam, graph(), 'Ort', 'Stadt').kind).toEqual('none');
    await renamePage(foam, graph(), 'Ort', 'Stadt');
    expect(exists('pages/Stadt___Berlin.md')).toBe(true);
    expect(read('pages/Links2.md')).toEqual('- [[Stadt/Berlin]]');
  });

  it('merges into an existing page after asking', async () => {
    await reset({
      'pages/Alt.md':
        'alias:: Früher\ntags:: projekt\n\n- erster Block [[Alt]]\n\t- Kind',
      'pages/Neu.md': 'tags:: aktiv\n\n- schon da',
      'pages/Links3.md': '- [[Alt]] #Alt [[Früher]] [[Neu]]',
    });
    const ask = vi.spyOn(vscode.window, 'showWarningMessage');
    ask.mockResolvedValueOnce(undefined);
    expect(await renamePage(foam, graph(), 'Alt', 'neu')).toBe(false);
    expect(exists('pages/Alt.md')).toBe(true);

    ask.mockResolvedValueOnce('Merge' as any);
    expect(await renamePage(foam, graph(), 'Alt', 'neu')).toBe(true);
    expect(exists('pages/Alt.md')).toBe(false);
    expect(read('pages/Neu.md')).toEqual(
      'alias:: Früher\ntags:: aktiv, projekt\n\n- schon da\n- erster Block [[Neu]]\n\t- Kind\n'
    );
    expect(read('pages/Links3.md')).toEqual(
      '- [[Neu]] #Neu [[Früher]] [[Neu]]'
    );
    ask.mockRestore();
  });

  it('changes title:: instead of the file for pages named by it', async () => {
    await reset({
      'pages/datei.md': 'title:: Mein Titel\n\n- x',
      'pages/Links4.md': '- [[Mein Titel]]',
    });
    await renamePage(foam, graph(), 'Mein Titel', 'Anderer Titel');
    expect(read('pages/datei.md')).toEqual('title:: Anderer Titel\n\n- x');
    expect(read('pages/Links4.md')).toEqual('- [[Anderer Titel]]');
  });

  it('refuses what Logseq would not do', async () => {
    await reset({
      'pages/A.md': '- a',
      'pages/A___B.md': '- b',
      'pages/X___B.md': '- taken',
    });
    expect(() => planRename(foam, graph(), 'A', 'X')).toThrow('exist already');
    expect(() => planRename(foam, graph(), 'A', 'A/B')).toThrow(
      'below "A" already'
    );
    expect(planRename(foam, graph(), 'A', 'A/Z').children[0].to).toEqual(
      'A/Z/B'
    );
    expect(() => planRename(foam, graph(), 'A', ' ')).toThrow('needs a name');
    expect(() => planRename(foam, graph(), 'Nichts', 'Y')).toThrow('no page');
  });

  it('renames with F2 on a link', async () => {
    await reset({
      'pages/Ziel.md': '- z',
      'pages/Links6.md': '- [[Ziel]] und mehr',
    });
    const document = await vscode.workspace.openTextDocument(
      vscode.Uri.file(path.join(root, 'pages', 'Links6.md'))
    );
    const edit = await new NoteRenameProvider(foam).provideRenameEdits(
      document,
      new vscode.Position(0, 4),
      'Ziel/Neu',
      null
    );
    expect((edit as vscode.WorkspaceEdit).size).toEqual(0);
    expect(exists('pages/Ziel___Neu.md')).toBe(true);
    expect(read('pages/Links6.md')).toEqual('- [[Ziel/Neu]] und mehr');
  });

  it('merges texts without losing blocks', () => {
    expect(mergeTexts('- ', 'alias:: B\n\n- eins')).toEqual(
      'alias:: B\n\n- eins\n'
    );
    expect(mergeTexts('- ', '- eins')).toEqual('- eins\n');
    expect(mergeTexts('- x\n', '- eins\n- zwei\n')).toEqual(
      '- x\n- eins\n- zwei\n'
    );
    expect(mergeTexts('- x', 'alias:: B, [[C D]]')).toEqual(
      'alias:: B, C D\n\n- x'
    );
  });
});
