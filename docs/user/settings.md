# Settings

Open **File → Preferences → Settings** and search for `lovs` to change them. Settings that Logseq also has, such as the journal title format and the task workflow, are read from your graph's `logseq/config.edn` instead.

## Editing

| Setting                      | Default     | What it does                                                                                                                                                    |
| ---------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lovs.outliner`              | on          | The outliner keys: `Tab`, `Shift+Tab`, `Enter`, `Shift+Enter`, `Alt+Shift+Up`/`Down` and `Backspace` work on blocks. Turn it off to get VS Code's own keys back |
| `lovs.livePreview`           | on          | Hides Markdown syntax outside the block you edit                                                                                                                |
| `lovs.timestamp.format`      | `**HH:mm**` | What `Ctrl+T` inserts, such as `[HH:mm]` or `dd.MM.yyyy HH:mm`. Put plain words in single quotes: `HH:mm 'Uhr'`                                                 |
| `lovs.journal.openOnStartup` | on          | Opens today's journal with the graph                                                                                                                            |
| `lovs.links.sync.enable`     | on          | Changes links when a page is renamed or moved                                                                                                                   |
| `lovs.links.hover.enable`    | on          | Shows a page when you hover over a link to it                                                                                                                   |
| `lovs.footnotes.enable`      | on          | Shows `[^1]` footnotes in the preview and on hover. Turn it off if another extension handles them                                                               |

## Pomodoro

| Setting                      | Default | What it does                        |
| ---------------------------- | ------- | ----------------------------------- |
| `lovs.pomodoro.workMinutes`  | 25      | Length of a focus round, in minutes |
| `lovs.pomodoro.breakMinutes` | 5       | Length of a break, in minutes       |

## Graph

| Setting                        | Default | What it does                                                                     |
| ------------------------------ | ------- | -------------------------------------------------------------------------------- |
| `lovs.graph.onStartup`         | off     | Opens the graph with the workspace                                               |
| `lovs.graph.navigateToPreview` | off     | A click on a node opens the page's preview instead of the page                   |
| `lovs.graph.style`             |         | Colours and sizes of the graph                                                   |
| `lovs.graph.views`             |         | Named sets of graph filters. A view named `Default` is used when the graph opens |

## Files

| Setting                             | Default                | What it does                                                                                                                                                   |
| ----------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lovs.files.include`                | everything             | Glob patterns of the files Lovs reads                                                                                                                          |
| `lovs.files.exclude`                | build and tool folders | Glob patterns of files Lovs ignores, such as `**/archive/**`                                                                                                   |
| `lovs.files.attachmentExtensions`   | `pdf mp3 …`            | File types shown as attachments rather than pages                                                                                                              |
| `lovs.placeholders.exclude`         |                        | Glob patterns of pages left out of **Placeholders**                                                                                                            |
| `lovs.dateSnippets.afterCompletion` | `createNote`           | What happens when you choose a date snippet such as `/today`: nothing (`noop`), the journal is created (`createNote`) or created and opened (`navigateToNote`) |
| `lovs.logging.level`                | `info`                 | How much Lovs writes to its output channel                                                                                                                     |
