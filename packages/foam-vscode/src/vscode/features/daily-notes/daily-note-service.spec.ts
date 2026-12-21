/* @unit-ready */
import { workspace, window } from 'vscode';
import {
  CREATE_DAILY_NOTE_WARNING_RESPONSE,
  OPEN_DAILY_NOTE_TEMPLATE_RESPONSE,
  createDailyNoteIfNotExists,
  getDailyNoteLinks,
  openDailyNoteFor,
} from './daily-note-service';
import {
  cleanWorkspace,
  closeEditors,
  createFile,
  deleteFile,
  getActiveTabViewType,
  makeFoamMock,
  MARKDOWN_EDITOR_VIEW_TYPE,
  showInEditor,
  withMarkdownEditorAssociation,
  withModifiedFoamConfiguration,
} from '../../../test/test-utils-vscode';
import { createTestNote } from '../../../test/test-utils';
import { fromVsCodeUri } from '../../utils/vsc-utils';
import { fileExists, readFile } from '../../services/editor';
import {
  getDailyNoteTemplateCandidateUris,
  ignoredDailyNoteSettingsNotice,
  legacyDailyNoteFrontmatter,
  legacyDailyNoteTemplate,
} from '@foam/core';
import {
  getDailyNoteTemplateUri,
  getTemplatesDir,
} from '../../../vscode/services/template-service';
import { URI } from '@foam/core';

describe('Daily note creation and template processing', () => {
  const DAILY_NOTE_TEMPLATE = ['.foam', 'templates', 'daily-note.md'];
  const roots = () => [fromVsCodeUri(workspace.workspaceFolders[0].uri)];

  beforeEach(async () => {
    // Ensure daily note templates are removed before each test
    for (const template of getDailyNoteTemplateCandidateUris(
      getTemplatesDir()
    )) {
      if (await fileExists(template)) {
        await deleteFile(template);
      }
    }
  });

  describe('Basic daily note creation', () => {

    it('Opens existing daily note when it already exists', async () => {
      const targetDate = new Date(2021, 8, 2);
      const foam = makeFoamMock();

      // Create the file first, where Logseq keeps the journal for that date
      const root = fromVsCodeUri(workspace.workspaceFolders[0].uri);
      const uri = root.joinPath('journals', '2021_09_02.md');
      await createFile('- Existing Note\n- Content here', [
        'journals',
        '2021_09_02.md',
      ]);

      const result = await createDailyNoteIfNotExists(targetDate, foam);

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

      await openDailyNoteFor(new Date(2021, 9, 5), makeFoamMock());

      expect(getActiveTabViewType()).toBeUndefined();
      expect(window.activeTextEditor.document.uri.path).toEqual(uri.path);

      await deleteFile(uri);
    });

    // A new note is filled in as a snippet, which needs a text editor.
    const expectCreatedInTextEditorWithCursorAtEnd = async (
      targetDate: Date
    ) => {
      await closeEditors();
      const result = await createDailyNoteIfNotExists(
        targetDate,
        makeFoamMock()
      );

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
