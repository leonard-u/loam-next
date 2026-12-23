import { commands, window } from 'vscode';
import { CommandDescriptor } from '../../utils/commands';
import { OpenResourceArgs, OPEN_COMMAND } from './open-resource';
import { URI } from '@lovs/core';
import {
  closeEditors,
  createFile,
  getActiveTabViewType,
  MARKDOWN_EDITOR_VIEW_TYPE,
  waitForNoteInFoamWorkspace,
  withMarkdownEditorAssociation,
} from '../../../test/test-utils-vscode';
import { deleteFile } from '../../services/editor';
import waitForExpect from 'wait-for-expect';

describe('open-resource command', () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    await closeEditors();
  });

  afterEach(async () => {
    await closeEditors();
  });

  it('URI param accept URI object, or path', async () => {
    const noteA = await createFile('Note A for open command');
    await waitForNoteInFoamWorkspace(noteA.uri);

    const uriCommand: CommandDescriptor<OpenResourceArgs> = {
      name: OPEN_COMMAND.command,
      params: {
        uri: noteA.uri,
      },
    };
    await commands.executeCommand(uriCommand.name, uriCommand.params);
    await waitForExpect(() => {
      expect(window.activeTextEditor).toBeTruthy();
      expect(window.activeTextEditor.document.uri.path).toEqual(noteA.uri.path);
    });

    await closeEditors();

    const pathCommand: CommandDescriptor<OpenResourceArgs> = {
      name: OPEN_COMMAND.command,
      params: {
        uri: noteA.uri.path,
      },
    };
    await commands.executeCommand(pathCommand.name, pathCommand.params);
    await waitForExpect(() => {
      expect(window.activeTextEditor).toBeTruthy();
      expect(window.activeTextEditor.document.uri.path).toEqual(noteA.uri.path);
    });
    await deleteFile(noteA.uri);
  });

  it('User is notified if no resource is found with URI', async () => {
    const spy = vi.spyOn(window, 'showInformationMessage');

    const command: CommandDescriptor<OpenResourceArgs> = {
      name: OPEN_COMMAND.command,
      params: {
        uri: URI.file('path/to/nonexistent.md'),
      },
    };
    await commands.executeCommand(command.name, command.params);

    await waitForExpect(() => {
      expect(spy).toHaveBeenCalled();
    });
  });

  it('opens the note in the editor associated with Markdown (#1742)', async () => {
    const noteA = await createFile('Note A for the association test');
    await waitForNoteInFoamWorkspace(noteA.uri);

    await withMarkdownEditorAssociation(async () => {
      await commands.executeCommand(OPEN_COMMAND.command, { uri: noteA.uri });

      await waitForExpect(() => {
        expect(getActiveTabViewType()).toEqual(MARKDOWN_EDITOR_VIEW_TYPE);
      });
    });

    await deleteFile(noteA.uri);
  });

  it('opens the note in the text editor when nothing is associated with Markdown (#1742)', async () => {
    const noteA = await createFile('Note A for the no-association test');
    await waitForNoteInFoamWorkspace(noteA.uri);

    await commands.executeCommand(OPEN_COMMAND.command, { uri: noteA.uri });

    await waitForExpect(() => {
      expect(getActiveTabViewType()).toBeUndefined();
      expect(window.activeTextEditor.document.uri.path).toEqual(noteA.uri.path);
    });

    await deleteFile(noteA.uri);
  });
});
