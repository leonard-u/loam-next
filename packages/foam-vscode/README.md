# Loam Next (preview)

Work on a Logseq graph of Markdown files in VS Code. Built on [Foam](https://github.com/foambubble/foam) and a successor in spirit to [Loam](https://github.com/CiceroIsBack/loam). Not affiliated with Logseq, Foam or Loam.

It starts when the folder you open holds `logseq/config.edn`. The journal title format, folders, hidden files and task workflow are read from there. Graphs of the Logseq database version are not supported.

## What it does

| | |
|---|---|
| Links | `[[Page]]`, `[[A/B/C]]` (stored as `A___B___C.md`), `#tag`, `#[[long tag]]`, `alias::`, `title::` and journal dates. Click to open or create a page, F2 to rename it with its links |
| Journal | Today's journal with `Alt+D`, plus previous and next journal |
| Search | Pages and blocks with `Ctrl+Alt+K` |
| Tasks | `Ctrl+Enter` goes through TODO, DOING, DONE (or LATER, NOW, DONE). **Logseq: Set Task Marker…** sets any other, such as WAITING or CANCELLED. **Logseq: Show Open Tasks** lists them |
| Collapsing | Blocks marked `collapsed:: true` are folded on opening. `Alt+C` sets or removes the mark |
| Queries | The number of results stands above each `{{query …}}`. Click it to list them |
| Time | `Ctrl+T` inserts the current time, bold by default. The format is set with `logseq.timestamp.format` |
| Tables | `Tab` and `Shift+Tab` move between cells and align the table. `Tab` in the last cell adds a row |
| Templates | **Logseq: Insert Template…** puts in any block marked `template::`, with `<% today %>`, `<% time %>`, `<% current page %>` and the like filled in. New journals start from the template set as `:default-templates {:journals …}` in `config.edn` |
| Agenda | The **Logseq** sidebar lists open `SCHEDULED:` and `DEADLINE:` blocks: overdue, then by day |
| Calendar | A month in the Logseq sidebar. Days with a journal have a dot; a click opens or creates that journal |
| Namespaces | A tree of all `A/B/C` pages in the Logseq sidebar |
| Tags | Foam's Tag Explorer lists `#tags` and `tags::` |
| Pomodoro | A timer in the status bar. Click to start or pause. Lengths are set with `logseq.pomodoro.workMinutes` and `breakMinutes` |

Backlinks, the graph and the panels come from Foam.

## Queries

Supported: page references, `"text"`, `and`, `or`, `not`, `task`/`todo`, `priority`, `property`, `page-property`, `page-tags`, `page`, `namespace` and `between`. `sort-by` is ignored. Advanced (Datalog) queries run in Logseq only.

## Known limits

- `((block references))` are not resolved yet.
- Renaming a page leaves the pages in its namespace as they are.
- Templates only fill in the dynamic variables listed above, not Logseq's full natural-language dates.
- The agenda shows repeating tasks on their next date only.
- Folding with the arrow in the margin is not written to the file. Only `Alt+C` is.
- It cannot run next to the Foam extension.

## Privacy

Foam's telemetry is removed. No usage data is sent.

## License

MIT. Copyright of Foam and Loam remains with their authors, see the LICENSE file.
