/* @unit-ready */
import { commands, window } from 'vscode';
import { createMarkdownParser, Location } from '@foam/core';
import {
  closeEditors,
  createFile,
  deleteFile,
  expectSameUri,
  getUriInWorkspace,
} from '../../../test/test-utils-vscode';
import { fileExists, readFile } from '../../services/editor';
import { createNote } from './create-note';

describe('Create New Page', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await closeEditors();
  });

  it('creates the page a link names, as the link writes it', async () => {
    const source = await createFile('- Plant [[Garden/Tomatoes]] in May', [
      'pages',
      'plans.md',
    ]);
    const link = createMarkdownParser().parse(source.uri, source.content)
      .links[0];
    const page = getUriInWorkspace('pages', 'Garden___Tomatoes.md');

    await createNote({
      sourceLink: Location.forObjectWithRange(source.uri, link),
    });

    expect(await readFile(page)).toEqual('- ');
    expectSameUri(page, window.activeTextEditor?.document.uri);
    await deleteFile(page);
    await deleteFile(source);
  });

  it('creates the page given as the title', async () => {
    const page = getUriInWorkspace('pages', 'Seeds.md');

    await createNote({ title: 'Seeds' });

    expect(await readFile(page)).toEqual('- ');
    expectSameUri(page, window.activeTextEditor?.document.uri);
    await deleteFile(page);
  });

  it('asks for the name of the page and creates it', async () => {
    const ask = vi
      .spyOn(window, 'showInputBox')
      .mockResolvedValueOnce('Garden/Beans');
    const page = getUriInWorkspace('pages', 'Garden___Beans.md');

    await commands.executeCommand('foam-vscode.create-note');

    expect(ask).toHaveBeenCalledWith({
      prompt: 'Name of the new page',
      placeHolder: 'e.g. Garden/Tomatoes',
    });
    expect(await readFile(page)).toEqual('- ');
    expectSameUri(page, window.activeTextEditor?.document.uri);
    await deleteFile(page);
  });

  it('does nothing when the name is cancelled or empty', async () => {
    vi.spyOn(window, 'showInputBox')
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce('  ');

    expect(await createNote()).toBeUndefined();
    expect(await createNote()).toBeUndefined();
    expect(window.activeTextEditor).toBeUndefined();
  });

  it('opens the page without changing it when its file exists', async () => {
    const existing = await createFile('- mine', ['pages', 'Compost.md']);

    const result = await createNote({ title: 'Compost' });

    expect(result.didCreateFile).toBe(false);
    expect(await readFile(existing.uri)).toEqual('- mine');
    expectSameUri(existing.uri, window.activeTextEditor?.document.uri);
    expect(await fileExists(getUriInWorkspace('Compost.md'))).toBe(false);
    await deleteFile(existing);
  });
});
