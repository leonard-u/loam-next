/* @unit-ready */
import { commands, ExtensionContext, window } from 'vscode';
import activate from './open-daily-note';
import { requireLogseqGraph } from '../../../logseq/active-graph';
import {
  closeEditors,
  deleteFile,
  expectSameUri,
  withModifiedConfiguration,
} from '../../../test/test-utils-vscode';

/** Starts the feature as the extension does, without a second command */
const start = async () => {
  vi.spyOn(commands, 'registerCommand').mockReturnValue({ dispose() {} });
  await activate({ subscriptions: [] } as unknown as ExtensionContext);
};

describe("Opening today's journal on start", () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await closeEditors();
  });

  it('opens the journal by default', async () => {
    const journal = requireLogseqGraph().journalUri(new Date());

    await withModifiedConfiguration(
      'lovs.journal.openOnStartup',
      undefined,
      start
    );

    expectSameUri(journal, window.activeTextEditor?.document.uri);
    await deleteFile(journal);
  });

  it('opens nothing when the setting is off', async () => {
    await closeEditors();

    await withModifiedConfiguration('lovs.journal.openOnStartup', false, start);

    expect(window.activeTextEditor).toBeUndefined();
  });
});
