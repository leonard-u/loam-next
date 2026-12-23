import { expect, test } from 'vitest';
import { openVSCode } from '../test/ui/vscode-window';

const GRAPH = {
  'logseq/config.edn': '{}',
  'pages/garden.md': '- Plant [[tomatoes]] in May.\n',
};

const DRAWN = { timeout: 15_000 };

test('the Lovs icon opens the sidebar, and its views carry the main buttons', async () => {
  const vscode = await openVSCode({ files: GRAPH });
  const { page } = vscode;
  await vscode.runCommand('View: Show Explorer');

  await page
    .locator('.part.activitybar')
    .getByRole('tab', { name: /^Lovs/ })
    .click();

  const header = (view: string) =>
    page.getByRole('button', { name: new RegExp(`^${view}`) }).first();
  const expanded = (view: string) => header(view).getAttribute('aria-expanded');
  await expect
    .poll(() => expanded('Calendar'), { ...DRAWN, message: 'Calendar is open' })
    .toBe('true');
  expect(await expanded('Agenda')).toBe('true');
  expect(await expanded('Linked References')).toBe('true');
  for (const view of [
    'Connections',
    'Namespaces',
    'All Pages',
    'Tag Explorer',
    'Placeholders',
  ]) {
    expect(await expanded(view), `${view} starts collapsed`).toBe('false');
  }

  const calendar = await vscode.webview('#weeks');
  await expect
    .poll(
      () =>
        calendar.evaluate(
          () => document.scrollingElement!.scrollHeight <= window.innerHeight
        ),
      { ...DRAWN, message: 'the whole month fits without scrolling' }
    )
    .toBe(true);

  await header('Calendar').click();
  await header('Agenda').hover();

  for (const button of [
    'Search Pages and Blocks',
    "Open Today's Journal",
    'Create New Page',
    'Show Graph',
  ]) {
    await expect
      .poll(
        () =>
          header('Agenda')
            .getByRole('button', { name: new RegExp(`^${button}`) })
            .isVisible(),
        { ...DRAWN, message: `the Agenda header shows ${button}` }
      )
      .toBe(true);
  }
  await vscode.screenshot('sidebar');
});
