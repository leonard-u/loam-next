import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { test } from 'vitest';
import { openVSCode } from '../test/ui/vscode-window';

// The pictures in the README, taken from an invented graph. The Screenshots
// workflow runs this and commits them to assets/screenshots.

const DEMO = path.join(__dirname, '..', '..', 'test-data', 'demo-graph');

function readTree(dir: string, prefix = ''): Record<string, string> {
  const files: Record<string, string> = {};
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = prefix ? `${prefix}/${name}` : name;
    if (statSync(full).isDirectory()) {
      Object.assign(files, readTree(full, rel));
    } else {
      files[rel] = readFileSync(full, 'utf8');
    }
  }
  return files;
}

const pad = (n: number) => String(n).padStart(2, '0');
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const day = (offset: number) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset);
};
const journal = (d: Date) =>
  `${d.getFullYear()}_${pad(d.getMonth() + 1)}_${pad(d.getDate())}.md`;
const planned = (d: Date) =>
  `<${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${
    WEEKDAYS[d.getDay()]
  }>`;

test('takes the README screenshots', async () => {
  const today = journal(day(0));
  const vscode = await openVSCode({
    files: {
      ...readTree(DEMO),
      [`journals/${journal(day(-3))}`]: '- Started [[The Overstory]]',
      [`journals/${journal(day(-1))}`]: [
        '- DONE Sow basil indoors',
        '- Walked to the allotment, [[Sam]] was there',
      ].join('\n'),
      [`journals/${today}`]: [
        '- **08:15** Coffee, then planning the day',
        '- TODO Repot the [[Garden/Tomatoes]] seedlings',
        `  SCHEDULED: ${planned(day(0))}`,
        '- DOING Write up notes for the [[Reading list]]',
        '- NOW Pick up seed compost #errands',
        `  DEADLINE: ${planned(day(1))}`,
        '- Call with [[Sam]] about the [[Garden]]',
        '\t- He liked the idea: ((6762f3a1-5c2e-4b8f-9d41-3a7e2c9b1f05))',
        '\t- **Next:** order the boards',
        '- TODO Mulch the beds',
        `  SCHEDULED: ${planned(day(2))}`,
        '- ',
      ].join('\n'),
    },
    settings: {
      'editor.minimap.enabled': false,
      'editor.fontSize': 14,
      'workbench.colorTheme': 'Default Dark Modern',
    },
  });
  const { page } = vscode;
  const settle = () => page.waitForTimeout(3000);

  await vscode.openFile(today);
  await page.keyboard.press('ControlOrMeta+End');
  await page
    .getByRole('tab', { name: /^Logseq/ })
    .first()
    .click();
  await settle();
  await vscode.screenshot('journal');

  await vscode.runCommand('Logseq: Search Pages and Blocks');
  await page
    .getByRole('textbox', { name: /^Search pages and blocks/ })
    .waitFor();
  await page.keyboard.type('tomato');
  await settle();
  await vscode.screenshot('search');
  await page.keyboard.press('Escape');

  await vscode.openFile('Garden.md');
  await page.keyboard.press('ControlOrMeta+End');
  // Away from the tab, whose tooltip would show
  await page.mouse.move(900, 600);
  await settle();
  await settle();
  await vscode.screenshot('page');
  console.log(
    'Code lenses:',
    JSON.stringify(
      await page.locator('.contentWidgets .codelens-decoration').allInnerTexts()
    ),
    await page
      .locator('.codelens-decoration')
      .evaluateAll(els => els.map(e => e.outerHTML))
  );
});
