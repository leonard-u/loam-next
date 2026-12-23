# Lovs

Work on a Logseq graph of Markdown files in VS Code. Built on [Foam](https://github.com/foambubble/foam) by Jani Eväkallio and contributors, and inspired by [Loam](https://github.com/CiceroIsBack/loam) by CiceroIsBack. Not affiliated with Logseq, Foam or Loam.

[Getting started](https://github.com/leonard-u/lovs/blob/main/docs/user/getting-started.md) · [Features](https://github.com/leonard-u/lovs/blob/main/docs/user/features.md) · [Settings](https://github.com/leonard-u/lovs/blob/main/docs/user/settings.md)

It starts when the folder you open holds `logseq/config.edn`. The journal title format, folders, hidden files and task workflow are read from there. Graphs of the Logseq database version are not supported.

![A journal with the live preview, the calendar and the agenda](https://raw.githubusercontent.com/leonard-u/lovs/main/packages/vscode/assets/screenshots/lovs-journal.png)

## What it does

| | |
|---|---|
| Editing | Outliner keys: `Tab`/`Shift+Tab` indent and outdent a block with its children, `Enter` starts or splits a block, `Shift+Enter` breaks a line within it, `Alt+Shift+Up`/`Down` move blocks, `Backspace` removes an empty block. Live preview hides Markdown syntax outside the block you edit (**Lovs: Toggle Live Preview**) |
| Links | `[[Page]]`, `[[A/B/C]]` (stored as `A___B___C.md`), `#tag`, `#[[long tag]]`, `alias::`, `title::` and journal dates. Click to open or create a page |
| Renaming | F2 on a link, **Lovs: Rename Page…**, or the pen in the sidebar. Pages below it in the namespace go along; a name that is taken merges the two pages after asking; pages with `title::` change that |
| Journal | Today's journal opens with the graph and with `Alt+D`, plus previous and next journal |
| Search | `Ctrl+Alt+K`: pages ranked by fuzzy match (aliases too), blocks with their parents, recent pages, and a new page from what you typed |
| Tasks | `Ctrl+Enter` goes through TODO, DOING, DONE (or LATER, NOW, DONE). **Lovs: Set Task Marker…** sets any other, such as WAITING or CANCELLED. **Lovs: Show Open Tasks** lists them |
| Collapsing | Blocks marked `collapsed:: true` are folded on opening. `Alt+C` sets or removes the mark |
| Queries | The number of results stands above each `{{query …}}`. Click it to list them |
| Time | `Ctrl+T` inserts the current time, bold by default. The format is set with `lovs.timestamp.format` |
| Tables | `Tab` and `Shift+Tab` move between cells and align the table. `Tab` in the last cell adds a row |
| Templates | **Lovs: Insert Template…** puts in any block marked `template::`, with `<% today %>`, `<% time %>`, `<% current page %>` and the like filled in. New journals start from the template set as `:default-templates {:journals …}` in `config.edn` |
| Block references | `((id))` shows the block's text, in the editor and the preview; hovering shows the block with its children, `F12` jumps to it. `{{embed ((id))}}` and `{{embed [[page]]}}` show the block or page in the preview. Typing `((` searches blocks and inserts a reference, adding the block's `id::` if it has none. **Lovs: Copy Block Reference** copies one for the block at the cursor. Linked References include blocks that refer to a block of the page |
| Images | Pasting or dropping an image into a page saves it to `assets/` under a Logseq-style name and links it, such as `![image.png](../assets/image_1766160000000_0.png)` |
| Agenda | The **Lovs** sidebar lists open `SCHEDULED:` and `DEADLINE:` blocks: overdue, then by day. **Lovs: Schedule** and **Lovs: Set Deadline** add or change the date of the block at the cursor: today, tomorrow, next Monday, in a week, or typed as `24.12.`, `+3d`, `fri 14:00` |
| Calendar | A month in the Lovs sidebar. Days with a journal have a dot; a click opens or creates that journal |
| Namespaces | A tree of all `A/B/C` pages in the Lovs sidebar |
| Pages | **All Pages** with references and last change, sorted by name, change or references, with orphans and journals as filters. **Linked References** shows the blocks that refer to the open page, with their parents and children |
| Tags | Foam's Tag Explorer lists `#tags` and `tags::` |
| Pomodoro | A timer in the status bar. Click to start or pause. Lengths are set with `lovs.pomodoro.workMinutes` and `breakMinutes` |

Backlinks, the graph and the panels come from Foam.

![Search across pages and blocks](https://raw.githubusercontent.com/leonard-u/lovs/main/packages/vscode/assets/screenshots/lovs-search.png)

![A page with a query, block properties and its linked references](https://raw.githubusercontent.com/leonard-u/lovs/main/packages/vscode/assets/screenshots/lovs-page.png)

## Queries

Above each `{{query …}}` a line shows how many results it has; a click lists them. Supported: page references, `"text"`, `and`, `or`, `not`, `task`/`todo`, `priority`, `property`, `page-property`, `page-tags`, `page`, `namespace` and `between`. `sort-by` is ignored.

Advanced queries (`#+BEGIN_QUERY`) run too when `:query` is a simple query, or Datalog that finds blocks or pages with `(pull ?b [*])`. It understands the attributes `:block/marker`, `priority`, `content`, `page`, `parent`, `refs`, `path-refs`, `scheduled`, `deadline`, `properties`, `uuid`, and for pages `:block/name`, `original-name`, `journal?`, `journal-day`, `properties`; the rules `task`, `priority`, `page-ref`, `page`, `property`, `page-property`, `between`, with `and`, `or`, `not`; comparisons, `contains?`, `clojure.string/includes?`, `starts-with?`, `ends-with?`, `get` and `str`; and the inputs `:today`, `:yesterday`, `:tomorrow`, `:-7d`/`:+7d` and `:current-page`. `:view` is ignored. Anything else, such as `:result-transform`, shows "Query not run" instead of a wrong result.

## Known limits

- The live preview hides syntax with a styling trick. Turn it off with `lovs.livePreview` if anything looks wrong.
- `Alt+Shift+Up`/`Down` replace VS Code's copy-line keys in a graph; `lovs.outliner` turns all outliner keys off.
- In advanced queries a property value is its text: `(get ?props :type)` gives `"book"`, where Logseq may give `#{"book"}`.
- Templates only fill in the dynamic variables listed above, not Logseq's full natural-language dates.
- The agenda shows repeating tasks on their next date only.
- Folding with the arrow in the margin is not written to the file. Only `Alt+C` is.

## Privacy

Foam's telemetry is removed. No usage data is sent.

## License

MIT. Foam's copyright remains with its authors; see the LICENSE file.
