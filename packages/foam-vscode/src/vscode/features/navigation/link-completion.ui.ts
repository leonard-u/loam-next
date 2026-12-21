import { expect, test } from 'vitest';
import { openVSCode } from '../../../test/ui/vscode-window';

// A small Logseq graph: the extension works only in Logseq graphs.
const NOTES = {
  'logseq/config.edn': '{}',
  'pages/garden.md': '- See [[watering]] for the schedule.\n',
  'pages/watering.md': '- Water in the morning, at the base of the plant.\n',
  'pages/mulching.md': '- It halves the watering.\n',
  'pages/jobs.md': '',
};

const DRAWN = { timeout: 15_000 };

test("typing [[ offers the graph's pages, and accepting one writes the link", async () => {
  const vscode = await openVSCode({ files: NOTES });
  await vscode.openFile('pages/jobs.md');
  await vscode.page.keyboard.type('Also [[');

  const suggest = vscode.page.getByRole('listbox', { name: 'Suggest' });
  const offered = () =>
    suggest
      .getByRole('option')
      .evaluateAll(options => options.map(o => o.getAttribute('aria-label')));
  await expect
    .poll(offered, { ...DRAWN, message: 'the pages are offered' })
    .toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^mulching/),
        expect.stringMatching(/^watering/),
      ])
    );

  await vscode.page.keyboard.type('mul');
  await suggest.getByRole('option', { name: /^mulching/ }).waitFor();
  await vscode.page.keyboard.press('Enter');

  await expect
    .poll(() => vscode.editorLines(), DRAWN)
    .toContain('Also [[mulching]]');
});

test('hovering a wikilink shows the page it links to', async () => {
  const vscode = await openVSCode({ files: NOTES });
  await vscode.openFile('pages/garden.md');

  await vscode.hoverText('watering');

  await expect
    .poll(() => vscode.page.getByRole('tooltip').innerText(), {
      ...DRAWN,
      message: 'the hover shows the linked page',
    })
    .toContain('Water in the morning, at the base of the plant.');
});
