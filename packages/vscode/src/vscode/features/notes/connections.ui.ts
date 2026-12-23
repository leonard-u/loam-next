import { expect, test } from 'vitest';
import { openVSCode } from '../../../test/ui/vscode-window';

// A small Logseq graph: the extension works only in Logseq graphs.
const NOTES = {
  'logseq/config.edn': '{}',
  'pages/watering.md': '- Water in the morning.\n',
  'pages/tomatoes.md': '- Curling leaves: check the [[watering]].\n',
  'pages/courgettes.md': '- Needs deep [[watering]] once a week.\n',
  'pages/garlic.md': '- Plant single cloves in autumn.\n',
};

const DRAWN = { timeout: 15_000 };

test('the Connections view lists the pages linking to the open page, and opens them', async () => {
  const vscode = await openVSCode({ files: NOTES });
  await vscode.openFile('pages/watering.md');
  await vscode.page.getByRole('button', { name: /^Connections/ }).click();

  const connections = vscode.page.getByRole('tree', { name: 'Connections' });
  const rows = () =>
    connections
      .getByRole('treeitem')
      .evaluateAll(items => items.map(i => i.getAttribute('aria-label')));
  await expect
    .poll(rows, { ...DRAWN, message: 'the linking pages are listed' })
    .toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^courgettes/i),
        expect.stringMatching(/^tomatoes/i),
      ])
    );
  expect(await rows()).not.toContainEqual(expect.stringMatching(/^garlic/i));

  await connections
    .getByRole('treeitem', { name: /check the \[\[watering\]\]/ })
    .click();

  await expect
    .poll(
      () =>
        vscode.page
          .getByRole('main')
          .getByRole('tab', { name: /^tomatoes\.md/ })
          .getAttribute('aria-selected'),
      { ...DRAWN, message: 'the linking page is open in the editor' }
    )
    .toBe('true');
});
