# Lovs: restructuring Loam Next before the first Marketplace release

- **Author:** leonard-u (Leonard), who maintains Loam Next
- **Status:** Proposed
- **Date:** 2026-12-20

---

## Overview

Lovs is a VS Code extension for working on a Logseq graph: a folder of Markdown
pages and journals with a `logseq/config.edn`. Today the code is a copy of Foam
0.51.0 (a general Markdown notes extension) with a Logseq layer added on top,
published on GitHub as "Loam Next" 0.4.0. Nobody has installed it yet.

This design turns that into one product called Lovs before the first release on
the VS Code Marketplace and Open VSX. It removes the Foam features that do not
fit a Logseq graph, gives every command and setting one name, moves the
packages to a layout of their own, and replaces Foam's documentation. Features
that stay keep working as they do in 0.4.0.

### Terms

- **Foam / Loam:** Foam (`foam.foam-vscode`) is the Markdown notes extension
  this code was copied from. Loam (`ciceroisback.loam`) is another Logseq
  extension for VS Code, which inspired this one.
- **Connections:** Foam's view of every link into and out of the current
  page, flat. **Linked References** is the Logseq-style view of the blocks
  that mention the current page, with their text.
- **Placeholders:** a view of `[[links]]` to pages that do not exist yet.
- **All Pages and its orphan toggle:** the Lovs view listing every page; the
  toggle shows only pages nothing links to.
- **Smart Folders:** Foam's saved queries shown as folders in a view.
- **Live preview:** hiding Markdown and Logseq syntax in the editor except on
  the line being edited. **Outliner:** Logseq's keys for blocks (Tab to
  indent, Enter for a new block, moving blocks).
- **`lovs.active`:** a VS Code context key Lovs sets to true once it has found
  a graph and loaded it, and never sets otherwise; menus, views and keys use it
  to show only in a graph. (Today it is `logseq.active`.)
- **This session / this sandbox:** where the design is implemented, a cloud
  sandbox that cannot download VS Code; distinct from a VS Code workspace.

## The Problem

The extension is two products in one, and it shows:

- **The palette mixes two names.** It lists 51 "Foam: …" commands next to 34
  "Logseq: …" commands. Settings are split between 32 `foam.*` and a few
  `logseq.*` keys.
- **Some Foam features do not fit a Logseq graph.** Link reference definitions
  write lines into every page that Logseq shows as stray text. Foam's
  templates (`.foam/templates`) are a second template system next to
  Logseq's. The Notes and Orphans views repeat what All Pages and Namespaces
  already show, with rules that do not match Logseq (journal days counted as
  orphans, block references unknown). Foam's lint flags every Logseq page for
  missing a heading.
- **About half of the `foam.*` settings do nothing in a Logseq graph**, such as
  link format, new-note folder, file extensions and the daily-note settings,
  because the Logseq layer decides those things from `config.edn`.
- **Code paths that never run.** In 8 places Foam features check whether the
  folder is a Logseq graph and otherwise behave like Foam. The "otherwise"
  only runs when the `logseq.enable` setting is switched off, which leaves a
  Foam extension running inside a Logseq graph.
- **The names clash.** "Loam Next" reads as the official successor of Loam, an
  older Logseq extension by CiceroIsBack. Its settings use `loam.*`, so that
  prefix is taken. The Foam command IDs (`foam-vscode.*`) are Foam's.
- **The repository carries Foam's weight.** Foam's documentation site (121
  files), its finished feature specs, its npm release tooling (changesets),
  a command-line tool, an MCP server and an agent loop are all built and
  tested in CI without being used.

Renaming commands and settings breaks people's settings and shortcuts once the
extension has users. Before the first release, it breaks nobody.

## Goals

- **G1 One name in the palette:** in a Logseq graph, every command of the
  extension appears as "Lovs: …". No "Foam:" or "Logseq:" category remains.
- **G2 Only settings that do something:** every setting is named `lovs.*`, and
  each one changes behaviour in a Logseq graph; a test checks that each
  declared setting is read in code (G11).
- **G3 Dropped features are gone:** Foam templates, link reference
  definitions, link-style conversion, the Notes and Orphans views, Smart
  Folders and Foam's `foam-query` blocks (with their JavaScript runner), Go to
  Note (and its `ctrl+alt+p` binding), HTML export, the AI part (similar
  notes, embeddings), Foam's _Lint_ command and its two rules, the
  telemetry stub, the `logseq.enable` setting, and the `foam-cli`,
  `foam-mcp` and `agent-loop` packages are removed from the package
  manifest, code, tests, workflows and docs. This is the full list.
- **G4 Kept features behave as in 0.4.0:** the graph, Connections,
  Placeholders, the automatic link warnings, random note, journal, templates,
  queries, block references, outliner, search, live preview and every other
  Logseq feature pass their unit, integration and UI tests. The screenshots
  differ only in names and in the sidebar layout of G10. The fixed values that
  replace removed settings keep today's behaviour in a graph (item 15).
  Behaviour that changes on purpose, and nothing else: today's journal opens
  on start by default; _Create New Note_ creates a Logseq page; the graph is
  looked for in every workspace folder, not only the first; an unreadable
  `config.edn` shows an error instead of a log line; next to Foam or Loam,
  Lovs runs with a notice instead of refusing to start; `ctrl+alt+p` no
  longer does anything; the journal commands are titled "Open Today's
  Journal" and "Open Journal for Date"; and the views move into the Lovs
  sidebar (G10).
- **G5 No double answers:** when Foam (`foam.foam-vscode`) or Loam
  (`ciceroisback.loam`) is active in the same workspace, Lovs keeps running and
  shows a notice naming the extension to disable for this workspace. When they
  are installed but not active there, Lovs says nothing.
- **G6 A layout of its own:** the repository has the packages `packages/core`
  (`@lovs/core`), `packages/vscode` (`lovs`) and `packages/graph-view`
  (`@lovs/graph-view`), all marked `private`, and the GitHub repository is
  `leonard-u/lovs`. A committed name map (Foam path or ID → Lovs path or ID)
  keeps Foam fixes portable. CI, Release and UI-test workflows pass.
- **G7 Credit where it is due:** both READMEs and the Marketplace page say the
  extension is built on Foam by Jani Eväkallio and contributors and inspired
  by Loam by CiceroIsBack. `LICENSE` keeps Foam's notice and adds
  "Copyright 2026 - present leonard-u".
- **G8 Lovs' own start and news:** a `lovs.*` setting opens today's journal
  when the graph opens, and after an update a What's New notice shows Lovs'
  release notes.
- **G9 Released:** version 0.5.0 is released with the Release workflow and
  published to the VS Code Marketplace and Open VSX, once Leonard has the
  store accounts (Open Questions).
- **G10 One sidebar:** every view of the extension (Calendar, Agenda, Linked
  References, Connections, Namespaces, All Pages, Tag Explorer, Placeholders)
  is in the Lovs sidebar, whose Activity Bar icon is a single-colour sprout;
  Calendar, Agenda and Linked References start open, the rest collapsed;
  search, today's journal, new page and the graph are one click away.
- **G11 Names stay right:** a unit test fails when a command, setting, view or
  context key outside `lovs.*` appears in the manifest or code (apart from the
  guard's extension IDs); when a view, menu entry or keybinding lacks the
  `lovs.active` condition (entries hidden with `when: false` excepted); when
  a declared `lovs.*` setting is read nowhere; or when two old names map to
  one new name in the name map.

## Non-Goals

- **Renaming internal names.** Classes such as `Foam`, `FoamWorkspace` and
  `FoamGraph` keep their names. Renaming them touches thousands of lines and
  changes nothing a user sees.
- **New Logseq features.** Repeating tasks, time tracking, unlinked
  references, the journals page, slash commands, favorites, default queries,
  zooming into a block, scheduled tasks on the journal, Copy Block Embed and
  Logseq lint rules come after 0.5.0, each with its own design.
- **Moving settings over.** Nobody has installed Loam Next, so no code reads
  old `foam.*` or `logseq.*` settings.
- **Plain Markdown folders.** Lovs only works in Logseq graphs; folders without
  `logseq/config.edn` are out of scope.
- **Following Foam by merging.** Fixes from newer Foam releases are brought
  over by hand, as `docs/dev/foam-updates.md` describes.
- **Logseq features that need more than a text editor:** whiteboards,
  flashcards, PDF highlights, org-mode files and publishing a website.

## Open Questions

- **Store accounts, Leonard's tasks before release:** a Marketplace publisher
  (its ID replaces the placeholder `loam-next-dev` in the manifest) and an
  Azure DevOps token for it (`VSCE_PAT`); an Open VSX account, its namespace
  (claimed for the publisher ID, then verified), and its token (`OVSX_PAT`).
  Both tokens become repository secrets. Until both exist, 0.5.0 is released
  on GitHub only.

## Critical User Journeys (CUJs)

### CUJ 1: First start on a graph

- **Given**: VS Code with Lovs installed from the Marketplace, and no Foam or
  Loam.
- **When**: the user opens a folder that holds `logseq/config.edn`.
- **Then**: today's journal opens (the start setting is on by default), the
  Lovs sidebar shows Calendar, Agenda and Linked References open, and typing
  "Lovs" in the palette lists every command of the extension, with no "Foam:"
  entries.

### CUJ 2: Foam or Loam installed as well

- **Given**: Lovs and Foam (or Loam) both installed and enabled.
- **When**: the user opens a Logseq graph, and Foam (or Loam) also activates
  there, for example because the folder holds a file Foam starts on (one of
  its `workspaceContains` activation events) or a Foam command or view is
  used.
- **Then**: Lovs runs and shows a notice naming the extension to disable for
  this workspace, because both would answer completion, hover and link
  warnings. After disabling it and reloading, CUJ 1 applies.
- **Given instead**: Foam is installed but does not activate in this folder.
- **Then**: no notice.

### CUJ 3: Update

- **Given**: Lovs 0.5.0 installed.
- **When**: a newer version is installed and the user opens a graph.
- **Then**: a notice says what is new in Lovs and links to its release notes.

## Technical Plan (Architecture)

### Shape after the restructuring

```text
packages/
  core/        @lovs/core        Foam's model (workspace, graph, parser, URIs)
                                 + logseq/ (pages, journals, blocks, queries, ...)
  vscode/      lovs              the extension: Foam features that stay
                                 + logseq/ (sidebar views, outliner, preview, ...)
  graph-view/  @lovs/graph-view  the graph webview (Lit component)

extension start (vscode/src/extension.ts)
  1. find the graph: the first workspace folder holding logseq/config.edn.
     None -> stop. A config.edn that exists but cannot be read or parsed ->
     an error notice naming the folder, then stop.
  2. load the workspace (Foam model with Logseq page naming)
  3. register features: Foam features that stay + Logseq features
  4. Foam or Loam active here? -> notice "disable X for this workspace".
     Checked at the end of start-up and again whenever a Markdown editor
     becomes active (where double answers would show), until shown once.
```

VS Code starts Lovs not only in folders with `logseq/config.edn` but whenever
one of its commands or views is used. What keeps Lovs out of other folders is
the `lovs.active` condition on every view, menu entry and keybinding (G11).

The work runs in four phases, in this order. Each step (each numbered item of
the Detailed Implementation Plan; in phase 1, step 2, each removed feature) is
one commit on `main`, built and tested locally (`yarn build`, unit tests, lint) before the commit.
With Leonard's go-ahead, each phase is pushed at its end so CI, the real-VS-Code
tests and the UI tests run, and the end of each phase is tagged
(`restructure-phase-1` … `-4`). Removing first means fewer files to rename
later.

### Phase 1: remove what Lovs does not use

1.  **Safety net first.** The UI tests of features that stay (graph,
    Connections, link completion) open folders that are not Logseq graphs.
    Since Loam Next only starts in a graph, they would fail; CI does not run
    them today (only the screenshot UI test runs), so nobody noticed. They
    move onto the demo graph in `test-data/demo-graph` and into CI before
    anything is removed, so a removal that breaks a kept feature shows up.
2.  **Remove features**, one commit each: the feature folder, its registration
    in the feature list, its commands, views, menus, keybindings and settings
    in the manifest, its tests, and its mentions in docs. The list is G3.
3.  **Lint:** the _Lint_ command and its two rules (missing heading, stale
    definitions) go, together with the core code that only they and link
    reference definitions use. The link warnings that appear while typing
    (ambiguous links, missing sections or blocks) stay.
4.  **One mode only.** `logseq.enable` goes. After start-up step 1 there is
    always a graph, so every branch on "is this a Logseq graph?" keeps only its
    Logseq side: 8 checks in 6 feature files and 5 branches in `extension.ts`
    (item 14). Foam-only helpers that served the other side (Foam's daily-note
    naming, the template engine, the JavaScript runner in
    `@foam/core/scripting`) go with it.
5.  **Settings:** item 15 is the single list of what stays and what goes, each
    entry checked in code. A removed setting whose value Lovs still needs is
    replaced by the value a graph uses today. The new setting
    `lovs.journal.openOnStartup` (default on) replaces
    `foam.openDailyNote.onStartup`.
6.  **Leftovers:** core code that only the removed packages and features used
    is deleted with them (items 9 and 11): most of `core/src/commands/`,
    `core/src/export/` and the CLI's settings reader. Item 16 removes the
    rest. knip finds the rest; it
    cannot find these, because core exports them and tests use them. The
    telemetry service file, already reduced to a stub, goes too.

### Phase 2: one name

- **Manifest:** `name` lovs, `displayName` Lovs, `description` "Logseq loves VS
  Code", `icon` unchanged. The publisher stays the placeholder until Leonard
  creates the real one.
- **IDs, mechanically:** every command `foam-vscode.<x>` or `logseq.<x>` becomes
  `lovs.<x>`; every setting `foam.<x>` or `logseq.<x>` becomes `lovs.<x>`;
  view IDs, the sidebar container (`logseq` becomes `lovs`, titled "Lovs"),
  context keys (`logseq.active` becomes `lovs.active`) and stored state keys
  follow the same rule. A handful of names are exceptions to the rule (item
  17). Every command gets the palette category "Lovs", and every view, menu
  entry and keybinding the condition `lovs.active`. The rule and its
  exceptions live in one data file, `scripts/foam-name-map.json`, which a
  script (`scripts/apply-name-map.mjs`) applies to the repository, and later
  to a Foam patch; the file stays for porting Foam fixes.
- **Code that reads settings** (`getFoamVsCodeConfig` and the Logseq layer's
  own reads) reads the `lovs` section.
- **Start-up guard becomes a notice:** the hard stop next to Foam goes, since
  no command clashes after the rename. Instead, when Foam or Loam is active in
  this workspace, a notice names it (G5).
- **Sidebar (G10):** Connections, Tag Explorer and Placeholders move into the
  Lovs container; order and default visibility as in G10; a single-colour
  Activity Bar icon; buttons for search, today's journal, new page and graph.
- **What's New:** the existing notice stays and reads `WHATS_NEW.md` from the
  extension folder, now written for Lovs and shipped in the package. Its
  "last seen" key becomes `lovs.whatsNew.lastSeen`.
- **Credits and licence:** both READMEs and the Marketplace page credit Foam
  and Loam; `LICENSE` adds "Copyright 2026 - present leonard-u" below Foam's
  notice; the README line that claims a Loam copyright is corrected.
- **Package and screenshots:** the package file becomes `lovs-<version>.vsix`;
  the Release and UI-test workflows and the screenshot names follow.
- **Name test (G11):** a unit test reads the manifest, the source and the
  name map and fails on the cases G11 lists.

### Phase 3: layout

- `packages/foam-core` moves to `packages/core`, `packages/foam-vscode` to
  `packages/vscode`, `packages/foam-graph` to `packages/graph-view`, with
  `git mv` so history follows. Package names become `@lovs/core`, `lovs` and
  `@lovs/graph-view`, all marked `private`, and every import of `@foam/core`
  and `@foam/graph-view` changes with them. Build, test and lint configuration
  (workspaces, Lerna, TypeScript paths, esbuild, Vitest), the workflows and the
  agent instructions follow the new paths.
- `scripts/foam-name-map.json` gains the folder and package rows, and
  `docs/dev/foam-updates.md` gains a recipe: the script rewrites a Foam patch
  through the map (Foam folders to Lovs folders, old names to new), then the
  patch is applied, reviewed and tested like any fix.
  The paths in that guide that refer to Foam's own repository stay as they
  are.
- Leonard renames the GitHub repository to `lovs` in its settings; GitHub
  redirects the old address. The local remote and every link in the
  repository then use the new address.

### Phase 4: documentation and tooling

- `docs/user` (Foam's user documentation) is replaced by a short Lovs guide:
  getting started, features, settings. `docs/dev` keeps the testing
  conventions and the Foam-fixes guide, and gets `releasing.md` for the
  Release workflow and the changelog.
- Foam's feature specs, the changesets setup and the command that drafts
  changesets go. `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md` and the READMEs
  describe the new layout.
- The checks before 0.5.0 (see Verification Plan) run, then 0.5.0 is released
  and published to both stores.

## Alternatives Considered

### Alternative A: Keep Foam's layout so Foam releases can be merged

- **Pros**: Foam fixes could be taken over by merging or applying Foam's diffs.
- **Cons**: Every file keeps Foam's names and structure; Foam features that do
  not fit a Logseq graph stay, because removing them makes every later merge
  conflict.
- **Reason for Rejection**: Rejected by author: Lovs will change faster than
  Foam and be restructured; fixes from Foam are brought over by hand
  (`docs/dev/foam-updates.md`).

### Alternative B: Other names

- **"Loam Next" with `loam.*`**: Rejected by author: reads as Loam's official
  successor, and `loam.*` settings clash with Loam's (`loam.graph.style`,
  `loam.files.ignore`), so one extension's setting stops working when both
  are installed.
- **"Loess", "Tilth", "Seedbed", "Rhizome"**: Rejected by author: not liked,
  or not starting with L.
- **"Lattice", "Lichen"**: Rejected: already used, by a VS Code extension
  ("Lattice Engine") and a notes service with an Obsidian plugin (lichen.wiki).
- **"Yaloam"**: Rejected by author: looks like YAML in lists, and ties the
  name to Loam again.
- **"Loavs"**: Rejected by author: reads as "loaves" and is hard to spell.
- **"Lode"** (Logseq + code): Not chosen by author.
- **Chosen: "Lovs"** (Logseq + VS Code): starts with L, follows Loam's way of
  merging two names, not found on Open VSX, npm or GitHub. Its reading as
  "loves" becomes the tagline.

### Alternative C: `lovs.*` IDs but "Logseq:" in the palette

- **Pros**: Users type the word they already know.
- **Cons**: Looks like an official Logseq extension.
- **Reason for Rejection**: Rejected by author: one name everywhere.

### Alternative D: Keep a separate Orphans view, made Logseq-aware

- **Pros**: Orphans visible at a glance in the sidebar.
- **Cons**: A second view for what All Pages' orphan toggle already shows.
- **Reason for Rejection**: Rejected by author: the toggle in All Pages is
  enough.

### Alternative E: Keep link reference definitions (off by default)

- **Pros**: `[[links]]` would be clickable on GitHub and in other Markdown
  viewers.
- **Cons**: When on, it writes lines into every page that Logseq shows as
  stray text and that change whenever links change.
- **Reason for Rejection**: Rejected by author: the graph is read only in
  Logseq and VS Code.

### Alternative F: Keep `foam-cli`, `foam-mcp` and `agent-loop`, or turn the MCP server into a Logseq one

- **Pros**: A Logseq-aware MCP server could give AI tools access to the graph.
- **Cons**: None of the three is used; all three are built and tested in CI.
- **Reason for Rejection**: Rejected by author: not needed. The history keeps
  them if a Logseq MCP server is wanted later.

### Alternative G: Keep `logseq.enable`

- **Pros**: Lovs could be switched off for one graph with a setting.
- **Cons**: Switched off, Lovs runs as Foam inside a Logseq graph, which keeps
  the Foam-only branches (8 in feature files, 5 in `extension.ts`) alive.
- **Reason for Rejection**: Rejected by author: VS Code already disables an
  extension per workspace.

### Alternative H: Read old `foam.*` and `logseq.*` settings during a transition

- **Pros**: Existing settings would keep working.
- **Cons**: Code that only exists for the transition.
- **Reason for Rejection**: Rejected by author: nobody has installed Loam Next.

### Alternative I: Rename internal classes (`Foam`, `FoamWorkspace`, ...)

- **Pros**: The code would read as Lovs throughout.
- **Cons**: Thousands of changed lines without a visible change; harder to
  compare with Foam when bringing fixes over.
- **Reason for Rejection**: Rejected by author: not worth it now; can happen
  file by file later.

### Alternative J: Keep the package folders where they are

- **Pros**: Foam patches keep applying by path; no change to build, test,
  workflow and agent configuration; users see no difference either way.
- **Cons**: The repository keeps saying `foam-core` and `foam-vscode` for code
  that is no longer Foam.
- **Reason for Rejection**: Rejected by author: the repository should have a
  layout of its own. The cost for porting Foam fixes is handled by the name map
  and the recipe in `docs/dev/foam-updates.md`.

### Alternative K: Refuse to start next to Foam or Loam (today's guard)

- **Pros**: Never two completion lists, hovers or sets of link warnings.
- **Cons**: After the rename no command clashes; a user who keeps Foam for
  other folders would have to disable it in every Logseq workspace, even where
  Foam never runs.
- **Reason for Rejection**: Rejected by author: a notice, only when Foam or
  Loam is active in the same workspace, is enough (G5).

### Alternative L: Leave the sidebar as it is until after 0.5.0

- **Pros**: The restructuring stays rename-and-remove; screenshots would differ
  only in names.
- **Cons**: The first Marketplace release would show Lovs views split between
  VS Code's Explorer and the Lovs sidebar.
- **Reason for Rejection**: Rejected by author: one sidebar is part of the
  first release (G10).

### Alternative M: Rename first, remove afterwards

- **Pros**: The name changes sooner.
- **Cons**: Files that are removed in the end would be renamed first.
- **Reason for Rejection**: Rejected by author: removing first leaves less to
  rename.

---

## Non-Functional Requirements

- **Rollout and rollback:** within a phase, each step is its own commit and can
  be reverted on its own. Phase 2's renames and phase 3's moves touch almost
  every file, so after them an earlier step no longer reverts cleanly: fixes go
  forward. If a phase turns out broken as a whole, a branch is cut from the
  tag of the phase before it, the fix is made there, and the phase's work is
  redone on top: for phase 2 by running the name script again (it is
  repeatable), for phase 3 by repeating the moves. `main` is then reset to
  that branch and force-pushed, only with Leonard's go-ahead (nobody else
  uses the repository). Nothing is released until the checks before 0.5.0
  pass.
- **Performance:** removing code is not expected to slow anything. The existing
  benchmarks (`yarn bench`, a 2x gate in CI) cover Foam's parsing and graph,
  but nothing in the Logseq layer; phase 4 adds benchmarks for block parsing,
  the block index, search matching and live preview on generated graphs of
  several sizes (item 29b), so later changes are guarded too. How the preview
  looks is checked by hand once before 0.5.0.
- **Privacy:** the AI part, the only code that talked to a local service
  (Ollama at `localhost:11434`), goes. Telemetry is already removed.

### Additional Resources

- `.agent/current-plan.md` (local, not committed): the decisions this design is built from.
- `docs/dev/foam-updates.md`: how Foam fixes are brought over.
- Elephant-Goldfish Model, github.com/google/elephant-goldfish-model.

### Future Improvements

- **Sidebar, after 0.5.0 (phase 5):** a badge on the Activity Bar icon with
  the number of overdue and due-today tasks; calendar days with scheduled
  tasks or deadlines marked apart from days that only have a journal; a
  Favorites view (from `:favorites`) and a Recent Pages view.

---

## Detailed Implementation Plan

Paths are relative to the repository root. Until phase 3, the packages keep
their current folders (`packages/foam-core`, `packages/foam-vscode`,
`packages/foam-graph`); below, `vscode/` means `packages/foam-vscode/` and
`core/` means `packages/foam-core/`. Every removal also removes the file's
tests (`*.test.ts`, `*.spec.ts`, `*.ui.ts` next to it) and its entries in
`vscode/package.json` (commands, menus, keybindings, views, settings).

Decisions taken while drafting (2026-12-20): today's journal opens on start by
default; Foam's `foam-query` blocks go; Foam's Go to Note goes (Search Pages and
Blocks covers it); date snippets (typing `/today` and similar to insert a link
to that day's journal) stay, because they already produce Logseq journal links.

### Phase 1, step 1: safety net

#### 1. `vscode/src/vscode/features/graph-webview/*.ui.ts`, `vscode/src/vscode/features/notes/connections.ui.ts`, `vscode/src/vscode/features/navigation/link-completion.ui.ts` (Modify)

- **Type / Scope**: UI tests (real VS Code window).
- **Proposed Changes**: open the demo graph (`vscode/test-data/demo-graph`,
  read the way `vscode/src/logseq/screenshots.ui.ts` reads it) instead of a
  plain folder, and assert on its pages (`Garden`, `Garden/Tomatoes`, `Sam`).
  Same behaviour checked as today.

#### 2. `.github/workflows/screenshots.yml` (Modify)

- **Type / Scope**: CI workflow.
- **Proposed Changes**: rename to `ui-tests.yml`; run all `*.ui.ts`, then
  commit screenshots as today. Trigger on changes under
  `vscode/src/**/*.ui.ts`, `vscode/src/test/ui/**` and the demo graph, and by
  hand. Each phase's last step runs it.

### Phase 1, step 2: remove features (one commit per bullet)

#### 3. Foam templates (Delete / Modify)

- Delete `vscode/src/vscode/features/notes/create-note-from-template.ts`,
  `vscode/src/vscode/features/notes/create-new-template.ts`.
- Modify `vscode/src/vscode/features/notes/index.ts`: drop their
  registration.
- Manifest: commands `foam-vscode.create-note-from-template`,
  `foam-vscode.create-new-template`; setting `foam.templates.folder`.
- **Why**: Logseq templates (`template::` blocks, _Insert Template_) are the
  one template system.

#### 4. Link reference definitions (Delete / Modify)

- Delete `core/src/lint/generate-link-references.ts`,
  `vscode/src/vscode/features/preview/remove-wikilink-references.ts`.
- Modify `vscode/src/vscode/features/editing/update-wikilinks.ts`: remove the
  code that rewrites definitions after a rename; keep the link updates.
- Modify `vscode/src/vscode/features/preview/foam-markdown-it.ts`: drop the
  definitions-removal plugin.
- Modify `vscode/src/vscode/config.ts`, `vscode/src/test/suite.ts`, `vscode/src/test/support/vitest-setup.ts`:
  drop `edit.linkReferenceDefinitions`.
- Manifest: command `foam-vscode.update-wikilink-definitions`; setting
  `foam.edit.linkReferenceDefinitions`.
- **Why**: writes lines Logseq shows as stray text.

#### 5. Link-style conversion (Delete / Modify)

- Delete `vscode/src/vscode/features/editing/convert-links.ts`,
  `vscode/src/lint/convert-links-format.ts`.
- Modify `vscode/src/vscode/features/editing/index.ts`,
  `vscode/src/lint/index.ts`: drop their exports and registration.
- Manifest: commands `foam-vscode.convert-wikilink-to-mdlink`,
  `foam-vscode.convert-mdlink-to-wikilink`.
- **Why**: Logseq treats only `[[Page]]` as a page reference.

#### 6. Notes and Orphans views (Delete / Modify)

- Delete `vscode/src/vscode/features/notes/notes-explorer.ts`,
  `vscode/src/vscode/features/notes/orphans.ts`.
- Modify `vscode/src/vscode/features/notes/index.ts`.
- Manifest: views `foam-vscode.notes-explorer`, `foam-vscode.orphans`, their
  `foam-vscode.views.notes-explorer.*` and `foam-vscode.views.orphans.*`
  commands and menus; setting `foam.orphans.exclude`.
- Keep `core/src/...getOrphans` only if something else uses it (step 6
  decides).
- **Why**: All Pages, Namespaces and the orphan toggle cover them.

#### 7. Smart Folders and Foam queries (Delete / Modify)

- Delete `vscode/src/vscode/features/smart-folders/` (all files),
  `vscode/src/vscode/features/preview/foam-query-options.ts`,
  `foam-query-renderer.ts`, `foam-query-renderer-web-extension.ts`.
- Modify `vscode/src/vscode/features/index.ts` (registration),
  `vscode/src/vscode/features/preview/foam-markdown-it.ts` (query plugin),
  `vscode/src/vscode/features/preview/wikilink-embed.ts` (embed/query cycle
  check goes with the query plugin).
- Delete `core/src/query/` (`dql.ts`, `html.ts`, `index.ts`, `js.ts`,
  `render-context.ts`, `saved.ts`, `saved-store.ts`), and its exports from
  `core/src/index.ts` and `core/src/scripting` (`renderJsQuery`).
- Manifest: view `foam-vscode.smart-folders`, commands
  `foam-vscode.views.smart-folders.*`.
- **Why**: Logseq's queries are the one query system; the JavaScript runner
  goes with it.

#### 8. Random note stays; Go to Note goes (Delete / Modify)

- Delete `vscode/src/vscode/features/navigation/go-to-note.ts`,
  `vscode/src/go-to-note/` (`note-items.ts`, `note-recency.ts`).
- Modify `vscode/src/vscode/features/navigation/index.ts`.
- Manifest: command `foam-vscode.go-to-note`, keybinding `ctrl+alt+p`.
- **Why**: Search Pages and Blocks covers it.

#### 9. HTML export (Delete / Modify)

- Delete `vscode/src/vscode/features/export-html-page/` (all files).
- Modify `vscode/src/vscode/features/index.ts`, `vscode/src/extension.ts`
  (the `foam.experimental` check).
- Delete `core/src/export/` (the site builder only HTML export and the CLI
  use) and its exports from `core/src/index.ts`.
- Manifest: command `foam-vscode.export-html-page`; setting
  `foam.experimental`.

#### 10. AI part (Delete / Modify)

- Delete `vscode/src/vscode/features/ai/`, `vscode/src/ai/`,
  `vscode/src/core/` (the shim that adds `embeddings` to `Foam`).
- Modify every import of `vscode/src/core/model/foam` to import `Foam` from
  the core package; `vscode/src/extension.ts` (embedding set-up);
  `vscode/src/test/foam-extension-test-host.ts` if it refers to embeddings.
- Manifest: commands `foam-vscode.show-similar-notes`,
  `foam-vscode.build-embeddings`, related view if any.

#### 11. Packages (Delete / Modify)

- Delete `packages/foam-cli/`, `packages/foam-mcp/`, `packages/agent-loop/`.
- Modify root `package.json` (scripts that name them), `.gitignore`,
  `.github/workflows/ci.yml`, `scripts/tag-release.js`, `AGENTS.md`,
  `.claude/skills/implement/SKILL.md`; regenerate `yarn.lock` with `yarn`.
- Delete the core code only these packages used, with its tests and exports
  in `core/src/index.ts`: in `core/src/commands/`, `note.ts`,
  `note-create.ts`, `outline.ts`, `rename.ts`, `search.ts`, `frontmatter.ts`,
  and in `list.ts` and `links.ts` everything except `listTags` and
  `traverseGraph`; `workspace.ts` stays (`uriToWorkspacePath`,
  `getRootUriFor`). `core/src/vscode-settings.ts` (the CLI's settings reader
  and its config cascade) goes, after `ALWAYS_EXCLUDED` moves into
  `core/src/model/foam.ts`, its only other user. `list.bench.ts` goes with
  the functions it measures. Each function's callers are checked with a
  search before it goes.
- Foam docs and specs that mention them go in phase 4.

### Phase 1, step 3: lint

#### 12. Lint command and rules (Delete / Modify)

- Delete `vscode/src/vscode/features/lint/commands.ts`,
  `core/src/lint/rule-missing-heading.ts`,
  `core/src/lint/rule-stale-definitions.ts`,
  `core/src/lint/generate-headings.ts`.
- Keep `core/src/lint/lint.ts` (the `LintIssue` model) and
  `vscode/src/lint/rule-check-links.ts` while
  `vscode/src/vscode/features/lint/wikilink-diagnostics.ts` uses them.
- Manifest: command `foam-vscode.lint`.
- **Why**: missing heading flags every Logseq page; stale definitions belong
  to item 4.

### Phase 1, step 4: one mode

#### 13. `vscode/src/logseq/active-graph.ts` (Modify)

- Drop the `logseq.enable` check.
- Look at every workspace folder, not only the first; the first one holding
  `logseq/config.edn` is the graph (documented in the user guide).
- A `config.edn` that exists but cannot be read or parsed shows an error
  notice naming the folder, instead of only a log line; Lovs then stops.
- Tests: graph in the second folder found; unreadable config shows the
  notice.
- Manifest: setting `logseq.enable`.

#### 14. The files with a Foam branch (Modify)

- Feature files, 8 checks of `getLogseqGraph()` in all:
  `vscode/src/vscode/features/editing/note-rename-provider.ts`,
  `navigation/link-completion.ts`, `notes/create-note.ts`,
  `daily-notes/daily-note-service.ts`, `tags/index.ts`,
  `tags/tag-completion.ts`.
- `vscode/src/extension.ts`, 5 branches on `graph`: the exclude globs
  (`excludesOf`), the Logseq parser plugin, the parser cache variant,
  `directoryMode` (stays `disabled`, as in a graph today) and `naming: graph`.
- Keep only the Logseq branch. In `link-completion.ts` that fixes the label
  to the title, the format to `[[wikilink]]` and turns alias insertion off,
  as today in a graph.
- `create-note.ts`: _Create New Note_ without a source link asks for a page
  name and creates the page the Logseq way (`graph.uriForNewPage`), instead
  of Foam's template and new-note path. This and the journal-on-start default
  (item 15) are the two behaviour changes in phase 1; tests cover both.
- Foam-only helpers left without callers (Foam daily-note naming, template
  lookup in `vscode/src/vscode/services/note-factory.ts`, the template engine
  in `core/src/templates/`) go in step 6 if nothing else uses them.

### Phase 1, step 5: settings

#### 15. `vscode/package.json`, `vscode/src/vscode/config.ts` (Modify)

- **Stay, renamed in phase 2:** `foam.files.exclude`, `foam.files.include`,
  `foam.files.attachmentExtensions`, `foam.links.sync.enable`,
  `foam.links.hover.enable`, `foam.footnotes.enable`,
  `foam.dateSnippets.afterCompletion`, `foam.placeholders.exclude`,
  `foam.graph.style`, `foam.graph.views` (named graph views, read in
  `graph-webview/index.ts`), `foam.graph.onStartup`,
  `foam.graph.navigateToPreview`, `foam.logging.level`, and the Logseq
  settings `logseq.timestamp.format`,
  `logseq.pomodoro.workMinutes`, `logseq.pomodoro.breakMinutes`,
  `logseq.outliner`, `logseq.livePreview`.
- **Go:** `foam.experimental`, `foam.supportedLanguages`,
  `foam.completion.label`, `foam.completion.useAlias`,
  `foam.completion.linkFormat` (fixed in a graph), `foam.files.notesExtensions`,
  `foam.files.defaultNoteExtension`, `foam.files.newNotePath`,
  `foam.templates.folder`, `foam.edit.linkReferenceDefinitions`,
  `foam.links.directory.mode` (fixed to `disabled`, the value a graph uses
  today: `[[A/B]]` is a page name, never a folder),
  `foam.dateLocale`, `foam.openDailyNote.*` (5 settings),
  `foam.orphans.exclude`, `foam.preview.embedNoteType` (fixed to today's
  default, `full-card`), `logseq.enable`.
- **New:** `lovs.journal.openOnStartup` (boolean, default `true`; created with
  its final name, so phase 2 does not rename it), read in
  `vscode/src/vscode/features/daily-notes/open-daily-note.ts` in place of
  `foam.openDailyNote.onStartup`.
- Each setting that goes is checked first with a search for its key (both the
  full key and the `getConfiguration('foam.<section>').get('<key>')` form);
  code that reads it uses the fixed value instead, and a test pins that value.

### Phase 1, step 6: leftovers

#### 16. Unused code (Delete)

- Delete the `@foam/core/scripting` subpath (`TemplateLoader`,
  `resolveDailyNote`, `noteCreate`, `renderJsQuery`): after items 3, 7 and 14
  nothing imports it. Remove its entry in `core/package.json` `exports`, its
  bundler workaround and the paragraph about it in `AGENTS.md`.
- Core code of removed features is deleted in their own items (9, 11); knip
  cannot see it, because core exports it and tests use it.
- Run knip on both packages for the rest; delete what the remaining features
  do not reach (expected: most of `core/src/templates/`, parts of
  `vscode/src/vscode/services/note-factory.ts`, `getOrphans`, which only the
  removed Orphans view calls; the All Pages toggle counts references itself),
  and `vscode/src/vscode/services/telemetry.ts` with
  `core/src/services/telemetry*`.
- A deletion stays only if unit, e2e and UI tests still pass.

### Phase 2: one name

#### 17. `scripts/foam-name-map.json`, `scripts/apply-name-map.mjs` (Create)

- **Type / Scope**: data file and script, kept.
- **Proposed Changes**: the map holds the rule (prefixes `foam-vscode.`,
  `foam.`, `logseq.` become `lovs.`) and its exceptions: view container
  `logseq` → `lovs`, view `foam-vscode.tags-explorer` → `lovs.tags`, webview
  panel type `foam-graph` → `lovs-graph`. The script expands the rule against
  the names declared in `vscode/package.json` and the stored state keys listed
  in the map (today `foam.whatsNew.lastSeen`, `foam.graph.viewState`,
  `foam.links.sync.markdownLinkNotificationShown`, `logseq.recentPages`,
  `foam-cache-version`; found by searching for `globalState` and
  `workspaceState`) into an explicit old → new list, refuses to run if two old names map to one new
  name (none do in 0.4.0: 85 commands, 38 settings, 12 views checked), and
  replaces only those exact names, never bare prefixes, in source, tests,
  manifest and, later, a Foam patch. Phase 3 adds folder and package rows.
  `docs/dev/foam-updates.md` explains how to use it.

#### 18. `vscode/package.json` (Modify)

- The journal commands `foam-vscode.open-daily-note` and
  `foam-vscode.open-daily-note-for-date` become `lovs.open-daily-note` and
  `lovs.open-daily-note-for-date`, titled "Open Today's Journal" and "Open
  Journal for Date"; their keybindings (`alt+d`, `alt+h`) stay.
- `name` `lovs`, `displayName` `Lovs`, `description` "Logseq loves VS Code",
  every ID renamed, `category` "Lovs" on every command, `lovs.active` in the
  `when` of every view, menu entry and keybinding (today Connections, Tag
  Explorer, Placeholders, the `rename-tag` editor menu entry, 24 palette
  entries and the `alt+d`/`alt+h` bindings have none; entries hidden with
  `when: false` stay without it), `config.logseq.*` in `when` clauses becomes
  `config.lovs.*`, view container
  `lovs` titled "Lovs", `activationEvents` `onWebviewPanel:lovs-graph` and
  `workspaceContains:logseq/config.edn`; `repository`, `bugs`, `homepage`
  point to `github.com/leonard-u/lovs`; scripts use `lovs-<version>.vsix`.

#### 18a. Sidebar icon and search button (Create / Modify)

- Create `vscode/assets/icon/lovs-activity.svg`: the sprout-on-soil icon as a
  single-colour 24×24 outline, as VS Code requires for the Activity Bar.
- `vscode/package.json`: the `lovs` view container uses it; a `view/title`
  menu entry puts a magnifier button for `lovs.search` at the top of the
  sidebar.
- Search keeps `ctrl+alt+k` (Leonard, 2026-12-20); `ctrl+alt+p` is freed by
  item 8 and left unassigned.
- **One sidebar:** the views `foam-vscode.connections`,
  `foam-vscode.tags-explorer` and `foam-vscode.placeholders` move from the
  `explorer` container to `lovs` (as `lovs.connections`, `lovs.tags`,
  `lovs.placeholders`), so every Lovs view is in one place.
- **Order and defaults:** Calendar, Agenda, Linked References (open);
  Connections, Namespaces, All Pages, Tag Explorer, Placeholders
  (`"visibility": "collapsed"`). Linked References and Connections both stay
  (Leonard, 2026-12-20).
- **Title buttons** (`view/title`, group `navigation`) on each of the three
  views that start open (Calendar, Agenda, Linked References), because VS Code
  shows a view's buttons only in that view's header: magnifier →
  `lovs.search`, calendar → `lovs.open-daily-note`, new file →
  `lovs.create-note`, graph → `lovs.show-graph`. The UI test checks they are
  reachable with Calendar collapsed.

#### 19. All source and test files that use an old ID (Modify)

- Every use of an old name in `vscode/src` and `core/src` (command IDs,
  setting keys, `getConfiguration('foam' | 'logseq' | 'foam.<section>')`,
  context keys) changes by running the script of item 17. Includes `vscode/src/vscode/config.ts` (`getFoamVsCodeConfig`
  reads `lovs`), the Logseq layer's own settings reads, `executeCommand`
  calls, `when` clauses, tree view IDs, webview panel type and stored state
  keys. Settings sections read with
  `getConfiguration('foam' | 'logseq' | 'foam.<section>')` are not names the
  script can replace exactly; they are changed by hand, about a dozen places,
  and the name test (item 20a) finds any left over.

#### 20. `vscode/src/extension.ts` (Modify)

- The hard stop next to Foam goes. At the end of activation, and again each
  time a Markdown editor becomes active (where double completion, hover and
  link warnings would show; Foam or Loam may activate after Lovs), Lovs checks
  `extensions.getExtension(id)?.isActive` for `foam.foam-vscode` and
  `ciceroisback.loam`; if one is active, a notice names it and suggests
  disabling it for this workspace, at most once per session; after that the
  listener is removed. The comment that
  justified the old guard goes with it.
- Output channel "Lovs".
- Tests: one with a mock extension active (notice shown), one installed but
  inactive (no notice).

#### 20a. `vscode/src/names.test.ts` (Create)

- **Type / Scope**: unit test, permanent (G11).
- **Proposed Changes**: reads `vscode/package.json` and fails when a command,
  setting, view, view container or context key is outside `lovs.*`; when a
  command lacks category "Lovs"; when a view, menu entry or keybinding lacks
  `lovs.active` in its `when` (`when: false` excepted); when a `when` uses
  `config.foam.` or `config.logseq.`; when a menu or keybinding names an
  undeclared command; when a declared `lovs.*` setting is read nowhere in
  `vscode/src` (allowlist for keys built at runtime); and when the name map of
  item 17 maps two old names to one new name. Scans `vscode/src` (excluding
  tests) for `getConfiguration('foam` / `'logseq`, `foam-vscode.` and
  `config.foam.`, with an allowlist for the guard's extension IDs.

#### 21. `vscode/WHATS_NEW.md` (Modify), `vscode/.vscodeignore` (Modify)

- Rewrite for Lovs 0.5.0; stop excluding it from the package.

#### 22. Credits and licence (Modify)

- `LICENSE`, `vscode/LICENSE`: add "Copyright 2026 - present leonard-u" after
  Foam's notice.
- `README.md`, `vscode/README.md`: name Lovs, credit Foam (Jani Eväkallio and
  contributors) and Loam (CiceroIsBack), correct the Loam-copyright line,
  screenshot links to `lovs-*.png`.

#### 23. Workflows and screenshots (Modify)

- `.github/workflows/release.yml`, `ui-tests.yml`, `ci.yml`: `yarn workspace
lovs`, `lovs-<version>.vsix`, screenshot names `lovs-*.png`.
- `vscode/assets/screenshots/loam-next-*.png` (Delete; the UI test writes
  `lovs-*.png`).

### Phase 3: layout

#### 24. Package folders (Move)

- `git mv packages/foam-core packages/core`,
  `git mv packages/foam-vscode packages/vscode`,
  `git mv packages/foam-graph packages/graph-view`.

#### 25. Package names and imports (Modify)

- `packages/core/package.json` `@lovs/core`, `packages/graph-view/package.json`
  `@lovs/graph-view`, `packages/vscode/package.json` dependencies.
- Every `@foam/core`, `@foam/core/scripting` and `@foam/graph-view/*` import
  (found with `git grep -l "@foam/"`) changes to `@lovs/...`.
- `tsconfig*.json`, `packages/vscode/esbuild*.js`,
  `packages/vscode/vitest*.mts`, `lerna.json`, root `package.json`,
  `.vscode/tasks.json`, `.vscode/launch.json`: new paths and names.
- All three `package.json` files get `"private": true`; the core package's
  `repository` points at `leonard-u/lovs`.
- `.github/workflows/*.yml`, `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`,
  `.claude/**`, `docs/dev/*.md`: new paths and names, except the paths in
  `docs/dev/foam-updates.md` that refer to Foam's own repository.
- `scripts/foam-name-map.json`: add rows for folders and package names.
- `docs/dev/foam-updates.md`: add the recipe for applying a Foam patch to the
  new layout: `scripts/apply-name-map.mjs` rewrites the patch (Foam folders to
  Lovs folders, old names to new), then `git apply`; the result is reviewed by
  hand and tested like any fix.

#### 26. Repository rename (Leonard, then Modify)

- Leonard renames `leonard-u/loam-next` to `leonard-u/lovs` on GitHub.
- Then `git remote set-url origin https://github.com/leonard-u/lovs.git`, and
  every `leonard-u/loam-next` link in the repository changes.

### Phase 4: documentation and tooling

#### 27. `docs/user/` (Delete and Create)

- Delete Foam's user docs (`docs/user/**`).
- Create `docs/user/getting-started.md`, `docs/user/features.md`,
  `docs/user/settings.md` for Lovs; the READMEs link to them.

#### 28. `docs/dev/` (Modify)

- Delete `docs/dev/releasing-foam.md` and Foam's design notes that describe
  removed parts; create `docs/dev/releasing.md` (Release workflow, writing
  `CHANGELOG.md` and `WHATS_NEW.md`, publishing to both stores); keep
  `testing-conventions.md` and `foam-updates.md`.

#### 29. Tooling (Delete / Modify)

- Delete the `specs/` folders of Foam features (all except `specs/README.md`),
  `.changeset/`, `.claude/commands/update-changelog.md`,
  and the changeset scripts and dependencies in root `package.json`.
- Modify `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, `README.md`.

#### 29a. Note to CiceroIsBack (Create, not committed)

- `.agent/cicero-note.md`: a short message to Loam's author about Lovs,
  asking how they would like to be credited. Leonard reviews and posts it;
  nothing is posted from the session.

#### 29b. Benchmarks for the Logseq layer (Create)

- `packages/core/test/logseq-fixtures.ts`: builds, in memory with the existing
  helpers in `packages/core/test/test-utils.ts`, a graph of a given size:
  pages with nested blocks, tasks, tags, properties, block references,
  namespaces, and one journal per day. Also writable to a temporary folder
  for the manual check before 0.5.0.
- Benchmarks, each over several sizes (for example 500, 1,000, 2,000 and
  5,000 pages), the pattern of the existing
  `core/src/model/workspace-graph.bench.ts`:
  - `packages/core/src/logseq/blocks.bench.ts`: `parseBlocks` on every page.
  - `packages/core/src/logseq/preview.bench.ts`: what live preview does on
    each selection change in a long page: parsing the whole document and
    `previewSpans` on every line.
  - `packages/core/src/logseq/fuzzy.bench.ts`: `fuzzyScore` of a query
    against every page name and block, the work behind search.
  - `packages/vscode/src/logseq/block-index.bench.ts`: building the block
    index. It imports no `vscode`, so it runs in the extension's existing
    bench setup, which already holds
    `src/vscode/features/preview/foam-markdown-it.bench.ts`.
- CI's 2x gate covers them from then on. How the preview looks stays a manual
  check.

#### 30. Release (Modify)

- `packages/vscode/package.json` version `0.5.0`, `CHANGELOG.md` entry listing
  removed features and renamed commands and settings.
- `.github/workflows/release.yml`: a "Publish to Marketplace and Open VSX"
  choice using secrets `VSCE_PAT` and `OVSX_PAT`; the real publisher in the
  manifest once Leonard has it.

### Verification Plan

- **Compilation/Build**: `yarn build` at the root after every step.
- **Unit Tests**: `yarn test:unit` (core and extension) after every step.
- **Static Analysis & Linting**: `yarn lint`, the spelling check (`typos` with `typos.toml`, run in CI), `tsc --noEmit`
  per package.
- **E2E/Integration**: CI's real-VS-Code run (`yarn test:e2e`) and the UI
  tests (`ui-tests.yml`) at the end of each phase; screenshots differ only in
  names and, from phase 2, in the sidebar layout of G10.
- **Names**: `names.test.ts` (item 20a) passes from phase 2 on and stays.
- **Benchmarks**: `yarn bench` includes block parsing, live preview, search
  matching and the block index from phase 4 on (item 29b).
- **Not runnable in this session:** the real-VS-Code and UI tests need a VS
  Code download, which this sandbox cannot make. They run in CI when a
  phase is pushed, and on Leonard's machine when he wants them earlier.
- **Checks before 0.5.0**:
  - Leonard uses the build on his real graph on Windows (graph committed to
    Git or backed up first): journal, templates, queries, block
    references, rename, line endings and paths.
  - Once, by hand: the generated graph of 5,000 pages and 365 journals opened
    in VS Code; opening, search and live preview stay responsive (times noted
    in the release notes).
  - Keyboard shortcuts: every Lovs default compared with VS Code's own
    defaults on Windows; clashes changed or documented.
  - Lovs and the Logseq app open on the same graph: a change in either
    appears in the other.

---

_Drafted with EGM_
