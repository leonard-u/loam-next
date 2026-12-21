/* @unit-ready */
import { QuickPickItem, window, workspace } from 'vscode';
import { URI } from '@foam/core';
import { askUserForTemplate, getTemplatesDir } from './template-service';
import { writeFile } from './editor';
import {
  createFile,
  deleteFile,
  withSecondRoot,
} from '../../test/test-utils-vscode';

describe('getTemplatesDir', () => {
  it('should return the default .foam/templates directory', () => {
    const dir = getTemplatesDir();
    expect(dir.path).toContain('.foam/templates');
  });

  it('stays in the first workspace root, where new templates are created, when there are several', async () => {
    const firstRootDir = getTemplatesDir();
    await withSecondRoot(async () => {
      expect(getTemplatesDir().toFsPath()).toEqual(firstRootDir.toFsPath());
    });
  });
});

describe('askUserForTemplate', () => {
  it('shows the folder of a template only when another folder has one with the same label', async () => {
    await withSecondRoot(async root => {
      const firstFolder = workspace.workspaceFolders[0].name;
      const inFirst = await createFile('# First', [
        '.foam',
        'templates',
        'meeting.md',
      ]);
      const unique = await createFile('# Unique', [
        '.foam',
        'templates',
        'unique.md',
      ]);
      const inSecond = root.joinPath('.foam', 'templates', 'meeting.md');
      await writeFile(inSecond, '# Second');
      const pick = vi
        .spyOn(window, 'showQuickPick')
        .mockImplementationOnce((async () => undefined) as any);
      try {
        await askUserForTemplate();
        const items = pick.mock.calls[0][0] as (QuickPickItem & {
          templateUri: URI;
        })[];
        const itemFor = (uri: URI) =>
          items.find(item => item.templateUri.toFsPath() === uri.toFsPath());
        expect(itemFor(inFirst.uri).description).toEqual(firstFolder);
        expect(itemFor(inSecond).description).toEqual('notes');
        expect(itemFor(unique.uri).description).toBeUndefined();
      } finally {
        pick.mockRestore();
        await deleteFile(inFirst.uri);
        await deleteFile(unique.uri);
      }
    });
  });

  it('returns the template the user picked from another workspace root (#1711)', async () => {
    await withSecondRoot(async root => {
      const template = root.joinPath('.foam', 'templates', 'other-root.md');
      await writeFile(template, '# Other root');
      const pick = vi
        .spyOn(window, 'showQuickPick')
        .mockImplementationOnce(
          (async (items: QuickPickItem[]) => items[0]) as any
        );
      try {
        const picked = (await askUserForTemplate()) as URI;
        expect(picked.toFsPath()).toEqual(template.toFsPath());
      } finally {
        pick.mockRestore();
      }
    });
  });
});
