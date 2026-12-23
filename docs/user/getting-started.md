# Getting started

Lovs lets you work on a [Logseq](https://logseq.com) graph in VS Code. Your pages stay the Markdown files Logseq writes, so you can switch between the two apps.

## Install

Search for **Lovs** in the Extensions view (`Ctrl+Shift+X`) and click **Install**. To install a `.vsix` file instead, choose **Install from VSIX…** in the view's `…` menu.

## Open a graph

Choose **File → Open Folder…** and pick your graph: the folder that holds `logseq/config.edn`, next to `journals/` and `pages/`.

Lovs starts and opens today's journal. A heart appears in the Activity Bar on the left; it opens the Lovs sidebar with the agenda, the calendar and the other views.

Lovs reads your journal title format, folders, hidden files and task workflow from `config.edn`, so dates and tasks look as they do in Logseq. Graphs of the Logseq database version are not supported.

If your workspace has several folders, Lovs uses the first one that is a graph and ignores the others.

## First steps

- Type `[[` to link to a page. `Ctrl+Click` the link to open the page, or to create it if it does not exist yet.
- Press `Alt+D` to go back to today's journal.
- Press `Ctrl+Alt+K` to search pages and blocks.
- Press `Tab` and `Shift+Tab` to indent and outdent a block, as in Logseq.

[Features](features.md) shows what else Lovs can do; [Settings](settings.md) lists what you can change.

## Foam or Loam installed too?

If Foam or Loam is enabled in the same workspace, Lovs shows a notice: completions, hovers and link warnings would appear twice. Disable the other extension for this workspace in the Extensions view, or click **Don't show again** to keep both.
