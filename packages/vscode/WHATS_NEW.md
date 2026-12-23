# Lovs 0.5.0

Loam Next is now **Lovs**: Logseq loves VS Code.

## One name, one sidebar

- Every command is in the Command Palette under "Lovs", and every setting is under `lovs.*`. Settings written for Loam Next (`foam.*` and `logseq.*`) are no longer read; set them again under `lovs.*`.
- All views are in the Lovs sidebar: Calendar, Agenda and Linked References open, then Connections, Namespaces, All Pages, Tag Explorer and Placeholders. The header of an open view has buttons for search, today's journal, a new page and the graph.

## Pages and journals

- Today's journal opens when you open a graph. Turn this off with the setting `lovs.journal.openOnStartup`.
- **Create New Page** asks for a name and creates a Logseq page. Hovering a link to a missing page offers to create it.
- Renaming a page with F2 or **Rename Page** now moves its file as well.
- Lovs finds the graph in any folder of a multi-root workspace and loads only that folder.

## Gone

Parts of Foam that a Logseq graph does not use: note templates, Smart Folders and Foam queries, link reference definitions, link-style conversion, HTML export, the Lint command, the Notes and Orphans views, Go to Note (use search, `Ctrl+Alt+K`), the AI features, telemetry, and the Foam command-line tool and MCP server.

## Next to Foam or Loam

Lovs now runs when Foam or Loam is enabled as well, and says so, because completion, hovers and link warnings would then appear twice. Disable them for the graph's workspace in the Extensions view.

Lovs is built on [Foam](https://github.com/foambubble/foam) and inspired by [Loam](https://github.com/CiceroIsBack/loam).
