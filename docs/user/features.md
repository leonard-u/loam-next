# Features

![A journal with the live preview, the calendar and the agenda](../../packages/vscode/assets/screenshots/lovs-journal.png)

## Writing in blocks

Pages are outlines of blocks, as in Logseq:

- `Enter` starts a new block, `Shift+Enter` a new line within the block.
- `Tab` and `Shift+Tab` indent and outdent a block together with its children.
- `Alt+Shift+Up` and `Alt+Shift+Down` move a block.
- `Alt+C` folds a block and its children (`collapsed:: true`).
- `Ctrl+T` inserts the current time.

Live preview hides Markdown syntax such as `**` and `[[ ]]` everywhere except in the block you are editing. **Lovs: Toggle Live Preview** turns it off and on.

## Pages and links

- `[[Garden]]` links to the page Garden; `Ctrl+Click` opens it or creates it.
- `[[Projects/Garden]]` is a page in the namespace Projects. Its file is `Projects___Garden.md`.
- `#garden` and `#[[garden plans]]` are tags, which are links too.
- `alias:: Yard` on the first line makes `[[Yard]]` lead to the same page.

To rename a page, press `F2` on a link to it or run **Lovs: Rename Page…**. Every link to it changes, and so do the pages below it in its namespace. If the new name is already taken, Lovs offers to merge the two pages.

## Journals

Today's journal opens with the graph. `Alt+D` brings you back to it, and the calendar in the sidebar opens any other day. New journals start from your journal template in `config.edn`.

## Search

`Ctrl+Alt+K` searches page names, aliases and the text of every block. Typing `gar pla` finds "Garden plans". Pick **New page** to create a page with the name you typed.

## Tasks and agenda

- `Ctrl+Enter` cycles a block through TODO, DOING and DONE (or LATER, NOW and DONE, as set in `config.edn`). **Lovs: Set Task Marker…** sets any other marker, such as WAITING.
- **Lovs: Schedule** and **Lovs: Set Deadline** give the block a date. Type `fri 14:00`, `+3d` or `24.12.`, or pick today, tomorrow, next Monday or in a week.
- The agenda in the sidebar lists scheduled tasks and deadlines: overdue first, then by day. **Lovs: Show Open Tasks** lists every open task.

## Queries

A line above each `{{query …}}` shows how many results it has; click it to list them.

```
{{query (and (task TODO DOING) [[Garden]])}}
```

Simple queries and the common advanced queries work. The [extension's README](../../packages/vscode/README.md#queries) lists exactly what is supported.

## Block references and embeds

- Type `((` and search for a block to insert a reference to it, such as `((6750a1c2-…))`. The editor and the preview show the block's text.
- Hover over a reference to see the block with its children; `F12` jumps to it.
- `{{embed ((id))}}` and `{{embed [[Garden]]}}` show a block or a page in the preview.
- **Lovs: Copy Block Reference** copies a reference to the block at the cursor.

## Templates

Mark a block with `template:: weekly` to make it a template. **Lovs: Insert Template…** inserts it and fills in `<% today %>`, `<% time %>` and `<% current page %>`.

## Images

Paste or drop an image into a page. Lovs saves it in `assets/` and links it, as Logseq does.

## Tables

In a Markdown table, `Tab` and `Shift+Tab` move between cells and line the columns up. `Tab` in the last cell adds a row.

## The sidebar

The heart in the Activity Bar opens the Lovs sidebar:

- **Calendar**: a month; days with a journal have a dot.
- **Agenda**: scheduled tasks and deadlines.
- **Linked References**: the blocks that link to the open page.
- **Connections**: the links to and from the open page.
- **Namespaces**: all `A/B/C` pages as a tree.
- **All Pages**: every page with its references and last change.
- **Tag Explorer**: every `#tag` and `tags::`.
- **Placeholders**: links to pages that do not exist yet.

**Lovs: Show Graph** draws your pages and their links.

## Pomodoro

The timer in the status bar starts and pauses with a click. It runs 25 minutes of focus and 5 of break unless you change that in the [settings](settings.md).
