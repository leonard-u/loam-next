import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { expect, test } from 'vitest';
import { openVSCode } from '../test/ui/vscode-window';

const GRAPH = {
  'logseq/config.edn': '{}',
  'pages/garden.md': '- See [[watering]] for the schedule.\n',
  'pages/watering.md': '- Water in the morning.\n',
};

const DONE = { timeout: 15_000 };

test('F2 on a link renames the page, its file and the links to it', async () => {
  const vscode = await openVSCode({ files: GRAPH });
  await vscode.openFile('pages/garden.md');

  await vscode.hoverText('watering');
  await vscode.page.mouse.down();
  await vscode.page.mouse.up();
  await vscode.page.keyboard.press('F2');
  const box = vscode.page.getByRole('textbox', { name: /rename/i });
  await box.waitFor(DONE);
  await box.fill('irrigation');
  await vscode.page.keyboard.press('Enter');

  const file = (name: string) => path.join(vscode.folder, 'pages', name);
  await expect
    .poll(() => existsSync(file('irrigation.md')), {
      ...DONE,
      message: 'the page file is renamed',
    })
    .toBe(true);
  expect(existsSync(file('watering.md'))).toBe(false);
  await expect
    .poll(() => readFileSync(file('garden.md'), 'utf8'), {
      ...DONE,
      message: 'the link follows the page',
    })
    .toContain('[[irrigation]]');
});
