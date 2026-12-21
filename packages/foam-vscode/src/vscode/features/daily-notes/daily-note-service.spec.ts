/* @unit-ready */
import { workspace, window } from 'vscode';
import {
  createDailyNoteIfNotExists,
  openDailyNoteFor,
} from './daily-note-service';
import {
  cleanWorkspace,
  closeEditors,
  createFile,
  deleteFile,
  getActiveTabViewType,
  showInEditor,
  withMarkdownEditorAssociation,
} from '../../../test/test-utils-vscode';
import { fromVsCodeUri } from '../../utils/vsc-utils';

describe('Daily note creation and template processing', () => {
  describe('Basic daily note creation', () => {
    it('Opens existing daily note when it already exists', async () => {
      const targetDate = new Date(2021, 8, 2);

      // Create the file first, where Logseq keeps the journal for that date
      const root = fromVsCodeUri(workspace.workspaceFolders[0].uri);
      const uri = root.joinPath('journals', '2021_09_02.md');
      await createFile('- Existing Note\n- Content here', [
        'journals',
        '2021_09_02.md',
      ]);

      const result = await createDailyNoteIfNotExists(targetDate);

      expect(result.didCreateFile).toBe(false);
      expect(result.uri).toEqual(uri);

      const doc = await showInEditor(uri);
      expect(doc.editor.document.getText()).toContain('Existing Note');
    });
  });

  describe('Editor associations (#1742)', () => {
    it('opens an existing daily note in the text editor when nothing is associated with Markdown', async () => {
      await closeEditors();
      const { uri } = await createFile('- Existing Note', [
        'journals',
        '2021_10_05.md',
      ]);

      await openDailyNoteFor(new Date(2021, 9, 5));

      expect(getActiveTabViewType()).toBeUndefined();
      expect(window.activeTextEditor.document.uri.path).toEqual(uri.path);

      await deleteFile(uri);
    });

    // A new note is filled in as a snippet, which needs a text editor.
    const expectCreatedInTextEditorWithCursorAtEnd = async (
      targetDate: Date
    ) => {
      await closeEditors();
      const result = await createDailyNoteIfNotExists(targetDate);

      expect(result.didCreateFile).toBe(true);
      expect(getActiveTabViewType()).toBeUndefined();
      const { document, selection } = window.activeTextEditor;
      expect(selection.active).toEqual(
        document.lineAt(document.lineCount - 1).range.end
      );

      await deleteFile(result.uri);
    };

    it('creates a daily note in the text editor with the cursor at the end', async () => {
      await expectCreatedInTextEditorWithCursorAtEnd(new Date(2021, 9, 6));
    });

    it('creates a daily note in the text editor with the cursor at the end, even with an association', async () => {
      await withMarkdownEditorAssociation(() =>
        expectCreatedInTextEditorWithCursorAtEnd(new Date(2021, 9, 7))
      );
    });
  });

  afterAll(async () => {
    await cleanWorkspace();
    await closeEditors();
  });
});
