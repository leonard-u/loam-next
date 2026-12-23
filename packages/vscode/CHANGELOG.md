# Change Log

## 0.5.0

Loam Next is now **Lovs**.

- Commands are under "Lovs" in the Command Palette, and settings under `lovs.*`. Settings under `foam.*` and `logseq.*` are no longer read; set them again under `lovs.*`
- All views are in the Lovs sidebar, opened by the heart in the Activity Bar
- Today's journal opens with the graph (`lovs.journal.openOnStartup`)
- **Create New Page** asks for a name and creates a Logseq page; hovering a link to a missing page offers to create it
- Renaming a page also moves its file
- In a multi-root workspace, Lovs finds the graph in any folder and loads only that one
- A notice appears when Foam or Loam is enabled in the same workspace
- Removed: note templates, Smart Folders and Foam queries, link reference definitions, link-style conversion, HTML export, the Lint command, the Notes and Orphans views, Go to Note (use search, `Ctrl+Alt+K`), the AI features, telemetry, and the command-line tool and MCP server

## 0.4.0

- Block references: `((id))` shows the block's text, hover shows the block, `F12` jumps to it; `{{embed}}` in the preview; `((` searches blocks; Copy Block Reference
- Advanced queries (`#+BEGIN_QUERY`) run: simple queries and common Datalog
- Schedule and Set Deadline commands with a date picker
- Pasted and dropped images go to `assets/`
- An icon of its own

## 0.3.0

- Outliner keys: indent, outdent, move, new and split blocks
- Live preview: Markdown syntax hidden outside the block being edited
- Search ranks pages by fuzzy match, shows block context and recent pages, and creates pages
- Renaming takes the namespace along, merges into an existing page, and works from a command and the sidebar
- All Pages and Linked References views

## 0.2.0

- Templates: insert any `template::` block; new journals start from the journal template
- Logseq sidebar with an agenda of scheduled tasks, a journal calendar and a namespace tree
- `tags:: [[page]]` entries show in the Tag Explorer
- Pomodoro timer in the status bar

## 0.1.2

- The time is bold by default: `**HH:mm**`

## 0.1.1

- `Ctrl+T` inserts the current time, in the format set with `logseq.timestamp.format`

## 0.1.0

First preview, based on Foam 0.51.0.

- Links by page name, namespace, alias, title, tag and journal date
- Journal commands, search, tasks, collapsing, queries and tables for Logseq graphs
- Foam's telemetry removed
