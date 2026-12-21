/* @unit-ready */

import { URI } from '@foam/core';
import { wait, waitForExpect } from '../../../test/test-utils';
import {
  closeEditors,
  createFile,
  cleanWorkspace,
  readFile,
  renameFile,
  showInEditor,
  deleteFile,
  getFoamFromVSCode,
  waitForNoteInFoamWorkspace,
} from '../../../test/test-utils-vscode';

/**
 * A rename only syncs what Foam has indexed, and a file created on disk is
 * indexed asynchronously, once the watcher reports it. A fixed sleep is not
 * enough for that on a loaded CI runner.
 */
const waitForNotesIndexed = (...notes: Array<{ uri: URI }>) =>
  Promise.all(notes.map(n => waitForNoteInFoamWorkspace(n.uri)));

describe('Note rename sync', () => {
  beforeAll(async () => {
    await closeEditors();
    await cleanWorkspace();
  });
  afterAll(closeEditors);

  describe('wikilinks', () => {
    it('should sync wikilinks to renamed notes', async () => {
      const noteA = await createFile(`Content of note A`, [
        'refactor',
        'wikilinks',
        'rename-note-a.md',
      ]);
      const noteB = await createFile(
        `Link to [[${noteA.name}]]. Also a [[placeholder]] and again [[${noteA.name}]]`,
        ['refactor', 'wikilinks', 'rename-note-b.md']
      );
      const noteC = await createFile(`Link to [[${noteA.name}]] from note C.`, [
        'refactor',
        'wikilinks',
        'rename-note-c.md',
      ]);
      const { doc } = await showInEditor(noteB.uri);

      const newName = 'renamed-note-a';
      const newUri = noteA.uri.resolve(newName);

      await waitForNotesIndexed(noteA, noteB, noteC);
      (await getFoamFromVSCode()).graph.update();
      await renameFile(noteA.uri, newUri);

      await waitForExpect(async () => {
        // check it updates documents open in editors
        expect(doc.getText().trim()).toEqual(
          `Link to [[${newName}]]. Also a [[placeholder]] and again [[${newName}]]`
        );
        // and documents not open in editors
        expect((await readFile(noteC.uri)).trim()).toEqual(
          `Link to [[${newName}]] from note C.`
        );
      }, 1000);

      await deleteFile(newUri);
      await deleteFile(noteB.uri);
      await deleteFile(noteC.uri);
    });

    it('should sync when moving the note to a new folder', async () => {
      const noteA = await createFile(`Content of note A`, [
        'refactor',
        'first',
        'note-a.md',
      ]);
      const noteC = await createFile(`Link to [[note-a]] from note C.`);

      const newUri = noteA.uri.resolve('../note-a.md');
      await waitForNotesIndexed(noteA, noteC);
      (await getFoamFromVSCode()).graph.update();

      await renameFile(noteA.uri, newUri);

      await waitForExpect(async () => {
        const content = await readFile(noteC.uri);
        expect(content.trim()).toEqual(`Link to [[note-a]] from note C.`);
      });
      await deleteFile(newUri);
      await deleteFile(noteC.uri);
    });
  });

  describe('directory renames', () => {

    it('should not change unique wikilinks when a folder is renamed', async () => {
      // unique-note has no basename conflict — identifier stays [[unique-note]]
      const noteA = await createFile('Content of A', [
        'dir-rename-unique',
        'folderA',
        'unique-note.md',
      ]);
      const outside = await createFile('Link to [[unique-note]]', [
        'dir-rename-unique',
        'outside.md',
      ]);

      await waitForNotesIndexed(noteA, outside);
      (await getFoamFromVSCode()).graph.update();

      const folderAUri = noteA.uri.getDirectory();
      const folderBUri = folderAUri.getDirectory().joinPath('folderB');
      await renameFile(folderAUri, folderBUri);

      await waitForExpect(async () => {
        expect((await readFile(outside.uri)).trim()).toEqual(
          'Link to [[unique-note]]'
        );
      }, 1000);

      await deleteFile(outside.uri);
      await deleteFile(folderBUri);
    });

    it('should keep the moved notes in the workspace index under the new path', async () => {
      const noteA = await createFile('Content of A', [
        'dir-move-index',
        'idx-folderA',
        'indexed-note.md',
      ]);

      await waitForNotesIndexed(noteA);
      (await getFoamFromVSCode()).graph.update();

      const folderAUri = noteA.uri.getDirectory();
      const folderBUri = folderAUri.getDirectory().joinPath('idx-folderB');
      const movedNoteUri = folderBUri.joinPath('indexed-note.md');
      const foam = await getFoamFromVSCode();

      await renameFile(folderAUri, folderBUri);

      // Asserted immediately, with no wait: the rename must leave the index
      // consistent by itself. Waiting here would let the debounced watcher
      // create events re-add the note and mask the bug.
      expect(foam.workspace.find(movedNoteUri)).toBeTruthy();
      expect(foam.workspace.find(noteA.uri)).toBeFalsy();

      await deleteFile(folderBUri);
    });

  });

  describe('direct links', () => {
    beforeAll(async () => {
      await closeEditors();
      await cleanWorkspace();
    });
    beforeEach(closeEditors);

    it('should not update markdown links on rename (delegated to VS Code built-in) - #1069', async () => {
      const originalLink = `Link to [note](../f1/note-a.md) from note B.`;
      const noteA = await createFile(
        `Content of note A. Lorem etc etc etc etc`,
        ['refactor', 'direct-links', 'f1', 'note-a.md']
      );
      const noteB = await createFile(originalLink, [
        'refactor',
        'direct-links',
        'f2',
        'note-b.md',
      ]);
      const { doc } = await showInEditor(noteB.uri);

      const newUri = noteA.uri.resolve('../note-a.md');
      await waitForNotesIndexed(noteA, noteB);
      (await getFoamFromVSCode()).graph.update();
      await renameFile(noteA.uri, newUri);

      // Foam does not update markdown links; the link should remain unchanged
      await wait(500);
      expect(doc.getText().trim()).toEqual(originalLink);

      await deleteFile(newUri);
      await deleteFile(noteB.uri);
    });
  });
});
