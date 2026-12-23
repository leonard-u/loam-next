# Lovs: restructuring Loam Next before the first Marketplace release

- **Author:** leonard-u (Leonard), who maintains Loam Next
- **Status:** Implemented. Phases 1 to 4 are on `main` (2026-12-23); the
  release of 0.5.0 waits for the checks before 0.5.0 and the store accounts.
- **Date:** 2026-12-20, approved 2026-12-21 after an Elephant-Goldfish review
  (stages 5 to 9). Gaps the review could not settle on paper are caught by
  the per-commit checks during implementation.

---

## Overview

Lovs is a VS Code extension for working on a Logseq graph: a folder of Markdown
pages and journals with a `logseq/config.edn`. Today the code is a copy of Foam
0.51.0 (a general Markdown notes extension) with a Logseq layer added on top,
published on GitHub as "Loam Next" 0.4.0. It has never been in a store; the
only way to install it is a `.vsix` file from GitHub, and Leonard knows of no
one but himself who has.

This design turns that into one product called Lovs before the first release on
the VS Code Marketplace and Open VSX. It removes the Foam features that do not
fit a Logseq graph, gives every command and setting one name, moves the
packages to a layout of their own, and replaces Foam's documentation. Features
that stay keep working as they do in 0.4.0, apart from the deliberate changes
listed in G4.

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
- **Double answers:** with Foam or Loam also running, two extensions answer
  the same thing: two completion lists, two hovers, two sets of link
  warnings, two Alt+D shortcuts.

## The Problem

The extension is two products in one, and it shows:

- **The palette mixes two names.** It lists 51 "Foam: …" commands next to 34
  "Logseq: …" commands. Settings are split between 32 `foam.*` and 6
  `logseq.*` keys.
- **Some Foam features do not fit a Logseq graph.** Link reference definitions
  write lines into every page that Logseq shows as stray text. Foam's
  templates (`.foam/templates`) are a second template system next to
  Logseq's. The Notes and Orphans views repeat what All Pages and Namespaces
  already show, with rules that do not match Logseq (journal days counted as
  orphans, block references unknown). Foam's lint flags every Logseq page for
  missing a heading.
- **19 of the 32 `foam.*` settings do nothing useful in a Logseq graph**, such
  as link format, new-note folder, file extensions and the daily-note
  settings, because the Logseq layer decides those things from `config.edn`
  (item 17 has the list).
- **Two behaviours in one extension.** In 13 places (8 checks in feature files,
  5 branches in `extension.ts`) the code checks whether the folder is a
  Logseq graph and otherwise behaves like Foam. The Foam side runs when
  `logseq.enable` is off, and also in any folder that is not a graph, because
  Foam's Explorer views and some commands have no condition and start the
  extension there.
- **The names clash.** "Loam Next" reads as the official successor of Loam, an
  older Logseq extension by CiceroIsBack. Its settings use `loam.*`, so that
  prefix is taken. The Foam command IDs (`foam-vscode.*`) are Foam's.
- **The repository holds much of Foam that Lovs does not use.** Foam's
  documentation site (121
  files), its finished feature specs, its npm release tooling (changesets),
  a command-line tool, an MCP server and an agent loop are all built and
  tested in CI without being used.

Renaming commands and settings breaks people's settings and shortcuts once the
extension has users. Before the first release, it breaks nobody.

## Goals

- **G1 One name in the palette:** in a Logseq graph, every command of the
  extension appears as "Lovs: …". No "Foam:" or "Logseq:" category remains.
- **G2 Only settings that do something:** every setting is named `lovs.*`, and
  each one changes behaviour in a Logseq graph. Item 17 checks each one by
  hand; afterwards a test catches a declared setting that no code reads
  (G11), which is the part a test can check.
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
  Logseq feature pass their unit, integration and UI tests. Tests that a phase
  rewrites assert the same thing before and after, apart from names and from
  running in a graph; tests of removed behaviour are deleted and listed in
  their commit message (item 14).
  The fixed values that replace removed settings keep today's behaviour in a
  graph (item 17). The screenshots differ only by the changes below. These
  changes are deliberate, and there are no others:
  - today's journal opens on start by default;
  - _Create New Note_ becomes _Create New Page_: it asks for a page name and
    creates a Logseq page;
  - link completion and the preview never treat `[[A/B]]` as a link to a
    folder (today they do in a graph, while the rest of Lovs does not);
  - the graph is looked for in every workspace folder, not only the first,
    and only that folder is loaded (other folders are ignored);
  - an unreadable `config.edn` shows an error instead of a log line;
  - next to Foam or Loam, Lovs runs with a notice instead of refusing to
    start (G5);
  - `ctrl+alt+p` no longer does anything;
  - Open Resource no longer takes a `filter` argument (it opens by link only);
  - command titles lose "Foam: " and "Logseq: "; the journal commands are
    titled "Open Today's Journal" and "Open Journal for Date", random note
    "Open Random Page";
  - every view and shortcut, `alt+d`/`alt+h` included, is available once the
    graph has loaded, not before (G11);
  - the views move into the Lovs sidebar (G10).
- **G5 A warning about double answers:** when Foam (`foam.foam-vscode`) or
  Loam (`ciceroisback.loam`) is enabled in a workspace where Lovs found a
  graph, Lovs keeps running and shows a notice naming the extension to
  disable for this workspace, with "Don't show again" for this workspace.
  Enabled is enough, because their shortcuts and views are there even before
  they start. Lovs does not prevent double answers itself.
- **G6 A layout of its own:** the repository has the packages `packages/core`
  (`@lovs/core`), `packages/vscode` (`lovs`) and `packages/graph-view`
  (`@lovs/graph-view`), all marked `private`, and the GitHub repository is
  `leonard-u/lovs`. A committed name map (Foam path or ID → Lovs path or ID)
  lets a script rewrite Foam fixes for the new names and folders. CI, Release
  and UI-test workflows pass.
- **G7 Credits:** both READMEs and the Marketplace page say the
  extension is built on Foam by Jani Eväkallio and contributors and inspired
  by Loam by CiceroIsBack. `LICENSE` keeps Foam's notice and adds
  "Copyright 2026 - present leonard-u".
- **G8 Journal on start and What's New:** the setting
  `lovs.journal.openOnStartup` (default on) opens today's journal when the
  graph opens, and after an update with new release notes a What's New notice
  shows them.
- **G9 Released:** version 0.5.0 is released with the Release workflow and
  published to the VS Code Marketplace and Open VSX, once Leonard has the
  store accounts (Dependencies).
- **G10 One sidebar:** every view of the extension (Calendar, Agenda, Linked
  References, Connections, Namespaces, All Pages, Tag Explorer, Placeholders)
  is in the Lovs sidebar, whose Activity Bar icon is a single-colour outline
  of a heart heading a Logseq outline;
  Calendar, Agenda and Linked References start open, the rest collapsed; the
  header of each open view has buttons for search, today's journal, new page
  and the graph.
- **G11 Names and scope stay right:** a unit test fails when a command,
  setting, view, context key, webview panel type or stored state key outside
  `lovs.*` appears in the manifest or code (apart from the notice's extension
  IDs); when a view, menu entry or keybinding lacks the `lovs.active`
  condition (entries hidden with `when: false` excepted); when a command has
  no Command Palette entry (each command needs one, with `lovs.active` or
  `when: false`, or it shows in every folder); when a declared `lovs.*`
  setting is read nowhere; or when two old names map to one new name in the
  name map.
- **G12 Speed of the Logseq code is measured:** block parsing, the block index,
  search matching and live preview have benchmarks on generated graphs of
  several sizes, and CI's 2x gate covers them once they are in its baseline.

## Non-Goals

- **Renaming internal names.** Classes such as `Foam`, `FoamWorkspace` and
  `FoamGraph` keep their names. Renaming them touches thousands of lines and
  changes nothing a user sees.
- **New Logseq features.** Repeating tasks, time tracking, unlinked
  references, the journals page, slash commands, favorites, default queries,
  zooming into a block, scheduled tasks on the journal, Copy Block Embed and
  Logseq lint rules come after 0.5.0, each with its own design.
- **Moving settings over.** No code reads old `foam.*` or `logseq.*` settings:
  Loam Next has never been in a store (Overview).
- **Plain Markdown folders.** Lovs only works in Logseq graphs; folders without
  `logseq/config.edn` are out of scope, also when they are open next to a
  graph.
- **Following Foam by merging.** Fixes from newer Foam releases are brought
  over by hand, as `docs/dev/foam-updates.md` describes.
- **Logseq features that need more than a text editor:** whiteboards,
  flashcards, PDF highlights, org-mode files and publishing a website.

## Open Questions

None. The one question, whether "Lovs" is free on the VS Code Marketplace, is
answered: it was not found on Open VSX, npm or GitHub (2026-12-20), and
Leonard searched the Marketplace before phase 2 and found no extension with
that display name. The Marketplace requires display names to be unique, so a
taken "Lovs" would have blocked publishing.

## Dependencies

- **Store accounts, Leonard's tasks before release:** a Marketplace publisher
  (its ID replaces the placeholder `loam-next-dev` in the manifest) and an
  Open VSX account with its namespace (claimed for the publisher ID, then
  verified). On both, a Trusted Publishing rule that allows
  `leonard-u/lovs` and its `release.yml` to publish; no token is stored.
  Until both exist, 0.5.0 is released on GitHub only.

## Critical User Journeys (CUJs)

### CUJ 1: First start on a graph

- **Given**: VS Code with Lovs installed (from a store, or from a `.vsix` while
  0.5.0 is on GitHub only), and no Foam or Loam enabled.
- **When**: the user opens a folder that holds `logseq/config.edn`.
- **Then**: today's journal opens (the start setting is on by default), the
  Lovs sidebar shows Calendar, Agenda and Linked References open, and typing
  "Lovs" in the palette lists every command of the extension, with no "Foam:"
  entries. The What's New notice also appears, because it has not been seen
  yet.

### CUJ 2: Foam or Loam enabled as well

- **Given**: Lovs and Foam (or Loam) both installed and enabled.
- **When**: the user opens a Logseq graph.
- **Then**: Lovs runs and shows a notice naming the extension to disable for
  this workspace, with "Don't show again". After disabling it and reloading,
  CUJ 1 applies. After "Don't show again", the notice does not return in this
  workspace.

### CUJ 2b: Foam disabled for the graph

- **Given**: Foam installed but disabled for this workspace.
- **When**: the user opens the graph.
- **Then**: no notice.

### CUJ 3: Update

- **Given**: Lovs 0.5.0 installed.
- **When**: a newer version is installed and the user opens a graph.
- **Then**: if the release notes (`WHATS_NEW.md`) changed since they were last
  seen, a notice says what is new in Lovs and links to them. A release
  without new notes shows nothing.

## Technical Plan (Architecture)

### Shape after the restructuring

```text
packages/
  core/        @lovs/core        Foam's model (workspace, graph, parser, URIs)
                                 + logseq/ (pages, journals, blocks, queries, ...)
  vscode/      lovs              the extension: Foam features that stay
                                 + logseq/ (sidebar views, outliner, preview, ...)
                                 depends on @lovs/core and @lovs/graph-view
  graph-view/  @lovs/graph-view  the graph webview (Lit component), bundled
                                 into the extension; depends on neither

extension start (vscode/src/extension.ts)
  1. find the graph: the first workspace folder holding logseq/config.edn.
     None -> stop. A config.edn that exists but cannot be read -> an error
     notice naming the folder, then stop.
  2. load only that folder (Foam model with Logseq page naming)
  3. register features: Foam features that stay + Logseq features;
     set lovs.active
  4. Foam or Loam enabled? -> notice "disable X for this workspace",
     unless "Don't show again" was chosen here
```

VS Code starts Lovs not only in folders with `logseq/config.edn` but whenever
one of its commands or views is used. What keeps Lovs out of other folders is
the `lovs.active` condition on every view, menu entry, keybinding and palette
entry (G11).

### How the work runs

Four phases, in this order; removing first leaves less to rename (Alternative
O). Each phase is a branch `restructure/phase-<n>` cut from `origin/main`.
Each numbered item of the Detailed Implementation Plan is one commit that
builds and passes on its own (in phase 1, items 3 to 13 each remove one
feature, in an order chosen so that each builds; item 14 moves all tests into a graph in one commit, and item 15 is one
commit per feature file), built and tested locally
(`yarn build`, unit tests, lint), then pushed to the branch with Leonard's
go-ahead so CI, the real-VS-Code tests and the UI tests run on it (item 2
makes the workflows run on these branches). When a phase is green, it lands on
`main` by rebase and fast-forward, as `AGENTS.md` requires. The last commit
of each phase is recorded here, to start from if a later phase has to be
redone: phase 1 ends at `5d797ff`, phase 2 at `4b5b122`, phase 3 at
`5dbac3b`, phase 4 at `00a9ce8`.

### Phase 1: remove what Lovs does not use

1.  **Safety net first.** The UI tests of features that stay (graph,
    Connections, link completion) open folders that are not Logseq graphs.
    Outside a graph, Loam Next runs Foam's side, not the Logseq one these
    tests will check after phase 1; and CI does not run them today (only the
    screenshot UI test runs). They move onto the demo graph and into CI
    before anything is removed, so a removal that breaks a kept feature shows
    up (items 1 and 2).
2.  **Remove features**, one commit each, with the core code only they use
    (items 3 to 13, the list of G3). The packages go first, because they
    import core code that later items delete; the _Lint_ rules go before link
    reference definitions, which they import. The link warnings that appear
    while typing stay. Two pieces of Foam's query code that kept embeds use
    (the embed cycle guard and HTML escaping) move into core instead.
3.  **One mode only.** First both test hosts get a graph, and tests that
    describe only Foam's side are deleted and listed in the commit message
    (item 14). Then every branch on "is this a Logseq graph?" keeps only its
    Logseq side: 8 checks in 6 feature files, one commit per file (item 15),
    then the 5 branches in `extension.ts` and the graph-folder-only start
    (item 16).
4.  **Settings:** item 17 is the single list of what stays and what goes, with
    the fixed value each removed setting leaves behind. The new setting
    `lovs.journal.openOnStartup` (default on) replaces
    `foam.openDailyNote.onStartup`.
5.  **Leftovers:** item 18 removes the `@foam/core/scripting` subpath and what
    nothing reaches any more (the template engine, the note factory), found by
    search and checked with an unused-code tool (knip).

### Phase 2: one name, one sidebar, Lovs' own texts

- **Manifest:** `name` lovs, `displayName` Lovs, `description` "Logseq loves VS
  Code", `icon` unchanged. The publisher stays the placeholder until Leonard
  creates the real one.
- **IDs, by rule:** every command `foam-vscode.<x>` or `logseq.<x>` becomes
  `lovs.<x>`; every setting `foam.<x>` or `logseq.<x>` becomes `lovs.<x>`;
  view IDs, the sidebar container (`logseq` becomes `lovs`, titled "Lovs"),
  context keys (`logseq.active` becomes `lovs.active`) and stored state keys
  follow the same rule, with a few exceptions (item 19). Every command gets
  the palette category "Lovs" and a palette entry, and every view, keybinding
  and menu entry that can show outside a Lovs view gets the condition
  `lovs.active`. The full old → new list is committed as data,
  `scripts/foam-name-map.json`; a script (`scripts/apply-name-map.mjs`)
  applies it to the repository in one commit, and later to a Foam patch.
- **Code that reads settings** (`getFoamVsCodeConfig` and the Logseq layer's
  own reads) reads the `lovs` section.
- **Start-up guard becomes a notice:** today's hard stop when Foam is installed
  goes, since no command clashes after the rename. Instead, when Foam or Loam
  is enabled in this workspace, a notice names it (G5).
- **Journal commands:** "Open Today's Journal" and "Open Journal for Date",
  keeping `alt+d`/`alt+h`.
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
  patch is applied, reviewed and tested like any fix. A rewritten patch has no
  common history with Lovs' files, so it applies without three-way merging;
  a patch that does not apply is ported by hand. The paths in that guide that
  refer to Foam's own repository stay as they are.
- Leonard renames the GitHub repository to `lovs` in its settings; GitHub
  redirects the old address. The local remote and every link in the
  repository then use the new address.

### Phase 4: documentation and tooling

- The Logseq benchmarks of G12, and a new CI baseline for them (item 30).
- `docs/user` (Foam's user documentation) is replaced by a short Lovs guide:
  getting started, features, settings. `docs/dev` keeps the testing
  conventions and the Foam-fixes guide, and gets `releasing.md` for the
  Release workflow and the changelog.
- Foam's feature specs, the changesets setup and the command that drafts
  changesets go. `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md` and the READMEs
  describe the new layout.
- A note to Loam's author about Lovs and the credit, which Leonard posts
  (item 34).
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

### Alternative B: Other names than "Lovs"

The chosen name, "Lovs" (Logseq + VS Code), starts with L as the author
wanted, merges two names the way Loam does, and reads as "loves", which gives
the tagline. The others:

- **"Loam Next" with `loam.*`**
  - **Pros**: Keeps today's name.
  - **Cons**: Reads as Loam's official successor; `loam.*` settings clash
    with Loam's (`loam.graph.style`, `loam.files.ignore`).
  - **Reason for Rejection**: Rejected by author: the clash makes one
    extension's settings stop working when both are installed.
- **"Loess"**
  - **Pros**: Soil name, like Loam, with L.
  - **Cons**: Not liked by the author.
  - **Reason for Rejection**: Rejected by author.
- **"Tilth", "Seedbed", "Rhizome"**
  - **Pros**: Garden and soil names, like Foam and Loam.
  - **Cons**: Do not start with L.
  - **Reason for Rejection**: Rejected by author.
- **"Lattice", "Lichen"**
  - **Pros**: L names.
  - **Cons**: Already used, by a VS Code extension ("Lattice Engine") and a
    notes service with an Obsidian plugin (lichen.wiki).
  - **Reason for Rejection**: Rejected by author: confusable with existing
    products.
- **"Yaloam"**
  - **Pros**: Credits Loam in the name.
  - **Cons**: Looks like YAML in lists; ties the name to Loam again.
  - **Reason for Rejection**: Rejected by author.
- **"Loavs"**
  - **Pros**: Same idea as Lovs.
  - **Cons**: Reads as "loaves" and is hard to spell.
  - **Reason for Rejection**: Rejected by author.
- **"Lode"** (Logseq + code)
  - **Pros**: Short, a real word.
  - **Cons**: "Code" is less specific than "VS Code"; "lode" carries no
    tagline.
  - **Reason for Rejection**: Rejected by author in favour of Lovs.

### Alternative C: `lovs.*` IDs but "Logseq:" in the palette

- **Pros**: Users type the word they already know.
- **Cons**: Looks like an official Logseq extension, and IDs and palette would
  disagree.
- **Reason for Rejection**: Rejected by author: being mistaken for Logseq's own
  extension costs more than users typing a new word.

### Alternative D: Keep a separate Orphans view, made Logseq-aware

- **Pros**: Orphans visible at a glance in the sidebar.
- **Cons**: A second view for what All Pages' orphan toggle already shows.
- **Reason for Rejection**: Rejected by author: one more view in the sidebar
  costs more than one click on the toggle.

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
- **Reason for Rejection**: Rejected by author: VS Code's "Disable
  (Workspace)" on the extension does the same for one graph.

### Alternative H: Read old `foam.*` and `logseq.*` settings during a transition

- **Pros**: Existing settings would keep working.
- **Cons**: Code that only exists for the transition.
- **Reason for Rejection**: Rejected by author: Loam Next was never in a store,
  so there are no settings to carry over.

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

- **Pros**: Never double answers.
- **Cons**: After the rename no command clashes; Lovs would not work at all
  until the user disables Foam for the workspace.
- **Reason for Rejection**: Rejected by author: a notice is enough (G5).

### Alternative L: Notice only when Foam or Loam is active, not merely enabled

- **Pros**: No notice for users whose Foam never starts in the graph.
- **Cons**: Foam's shortcuts (`alt+d`, `alt+h`) and Explorer views exist as
  soon as it is enabled, so the first key press or click can start it, and
  the notice would come late or not at all.
- **Reason for Rejection**: Rejected by author after review: warn when
  enabled, with "Don't show again".

### Alternative M: Load every workspace folder, as today

- **Pros**: Markdown in other open folders can be linked and searched.
- **Cons**: A code folder's READMEs, or a second graph, show up in All Pages,
  completion and the graph view; `:hidden` from the graph's `config.edn`
  applies to folders it does not describe.
- **Reason for Rejection**: Rejected by author: like Logseq, Lovs works on one
  graph.

### Alternative N: Leave the sidebar as it is until after 0.5.0

- **Pros**: The restructuring stays rename-and-remove; screenshots would differ
  only in names.
- **Cons**: The first Marketplace release would show Lovs views split between
  VS Code's Explorer and the Lovs sidebar.
- **Reason for Rejection**: Rejected by author: a split sidebar on the first
  public release costs more than the extra phase 2 work and new screenshots.

### Alternative O: Rename first, remove afterwards

- **Pros**: The name changes sooner.
- **Cons**: Files that are removed in the end would be renamed first.
- **Reason for Rejection**: Rejected by author: renaming files that are
  removed later is wasted work.

---

## Risks and Mitigations

- **The name script changes text it should not:** for example a `foam.` in a
  comment, a URL or test data. Mitigation: it replaces only exact names from
  an explicit list, never prefixes; the phase 2 diff is read in full; the
  name test and all test suites run on the branch before it lands.
- **A removal breaks a kept feature without a unit test noticing.**
  Mitigation: the UI tests move onto the demo graph first (phase 1, step 1)
  and run in CI on every pushed step.
- **Double answers next to Foam or Loam.** Mitigation: the notice (G5);
  Lovs does not try to switch the other extension off.
- **Someone publishes under Leonard's name.** Mitigation: Trusted Publishing;
  no token exists to leak, and only `release.yml` in `leonard-u/lovs` can
  publish, through a credential that expires after 15 minutes. After the
  repository rename (item 29), the rules are updated to the new name.
- **The name is taken on the Marketplace** (Open Questions), which would block
  publishing. Mitigation: checked before phase 2, so a new name costs nothing
  but this document's edits.
- **A user has a graph inside a multi-folder workspace** and expects other
  folders to be pages. Mitigation: the user guide says only the graph folder
  is loaded (Alternative M).

---

## Non-Functional Requirements

- **Rollout and rollback:** within a phase, each step is its own commit and can
  be reverted on its own. Phase 2's renames and phase 3's moves touch almost
  every file, so after them an earlier step no longer reverts cleanly: fixes go
  forward. If a phase turns out broken as a whole, a branch is cut from the
  last commit of the phase before it, the fix is made there, and the phase's work is
  redone on top: for phase 2 by running the name script again (it is
  repeatable), for phase 3 by repeating the moves. `main` is then reset to
  that branch and force-pushed, only with Leonard's go-ahead (nobody else
  uses the repository). Commits made by hand in phase 2 (the sidebar, What's
  New, credits) are cherry-picked onto the redone phase, not lost. Nothing is released until the checks before 0.5.0
  pass.
- **Performance:** removing code only takes work away. The existing
  benchmarks (`yarn bench`, a 2x gate in CI) cover Foam's parsing and graph,
  but nothing in the Logseq layer; G12 adds that. CI compares only against
  benchmarks already in its stored baseline, so item 30 also bumps the
  baseline's version to record the new ones. How the preview looks is checked
  by hand once before 0.5.0.
- **Privacy:** the AI part, the only code that talked to a local service
  (Ollama at `localhost:11434`), goes. Telemetry sends nothing today; its
  leftover stub goes too.

---

### Additional Resources

- [`docs/dev/foam-updates.md`](../dev/foam-updates.md): how Foam fixes are
  brought over.
- [Elephant-Goldfish Model](https://github.com/google/elephant-goldfish-model):
  the review method used for this design.

### Future Improvements

- **Sidebar, after 0.5.0:** a badge on the Activity Bar icon with
  the number of overdue and due-today tasks; calendar days with scheduled
  tasks or deadlines marked apart from days that only have a journal; a
  Favorites view (from `:favorites`) and a Recent Pages view.

---

## Detailed Implementation Plan

Paths are relative to the repository root. Until phase 3, the packages keep
their current folders; below, `vscode/` means `packages/foam-vscode/`, `core/`
means `packages/foam-core/` and `graph-view/` means `packages/foam-graph/`.
Code is named by file and function, not by line, because earlier items move
lines.

Rules for every removal (items 3 to 13):

- The files named are deleted with the tests next to them (`*.test.ts`,
  `*.spec.ts`, `*.ui.ts`, `*.bench.ts`), and every import, registration and
  barrel export of them goes (`core/src/index.ts`, `vscode/src/lint/index.ts`,
  feature `index.ts` files).
- Its entries in `vscode/package.json` go: commands, `commandPalette` and other
  menus, keybindings, views, `viewsWelcome`, settings.
- Its telemetry calls go with it.
- Tests of removed code go too, also in test files that stay; the item names
  those files.
- Docs are not touched; phase 4 replaces them.
- Before the commit: `yarn build`, the extension's `compile` script (`tsc`,
  which also type-checks the specs that only run in a real VS Code), unit
  tests and lint pass. The order below is the one in which every commit
  passes.

Decisions taken while drafting (2026-12-20): today's journal opens on start by
default; Foam's `foam-query` blocks go; Go to Note goes (Search Pages and Blocks
covers it); random note and date snippets stay; publishing uses Trusted
Publishing (no stored tokens).

### Phase 1, step 1: safety net

#### 1. UI tests in a graph (Modify)

- **Type / Scope**: UI tests in a real VS Code window.
- The three UI tests of kept features keep their notes and assertions, but
  their fixture becomes a small graph: `logseq/config.edn` (`{}`) plus the
  notes under `pages/`, written as Logseq blocks.
  - `graph-webview/graph-controls-panel.ui.ts`: the controls panel stays
    hidden across a reload; after the reload it waits for the `pages` folder
    in the Explorer instead of `alpha.md`.
  - `notes/connections.ui.ts`: with `watering` open, Connections lists the
    pages linking to it and opens one (labels compared without case, since
    page titles now come from file names).
  - `navigation/link-completion.ui.ts`: typing `[[` offers the pages and
    accepting one writes the link; hovering a link shows the page.
- The demo graph and the screenshot test stay as they are, so the README
  screenshots do not change.

#### 2. Workflows (Modify)

- Rename `.github/workflows/screenshots.yml` to `ui-tests.yml`. It runs every
  `*.ui.ts`, on every push to `main` and to `restructure/**`, and by hand.
- Screenshots are committed only on `main`. On other branches they are only
  uploaded as a workflow artifact (as on `main`), and the
  `screenshots-failed` branch is pushed only from `main`.
- `.github/workflows/ci.yml`: also runs on pushes to `restructure/**`.

### Phase 1, step 2: remove features (one commit per item)

#### 3. Packages `foam-cli`, `foam-mcp`, `agent-loop` (Delete / Modify)

- Delete `packages/foam-cli/`, `packages/foam-mcp/`, `packages/agent-loop/`.
- Delete the core code only these packages use (callers checked 2026-12-20):
  - in `core/src/commands/`: `note.ts`, `note-create.ts`, `outline.ts`,
    `rename.ts`, `search.ts`, `frontmatter.ts`; in `list.ts`, `listOrphans`,
    `listDeadends` and `listPlaceholders`; in `links.ts`, `linksData`; in
    `workspace.ts`, `resolveNote`;
  - `core/src/commands/list.bench.ts` (it measures those functions);
  - `cascadeFoamConfig` in `core/src/config.ts`;
  - `core/src/vscode-settings.ts` (the CLI's settings reader). Before that,
    `ALWAYS_EXCLUDED` and `filesExcludeGlobs` move from it to
    `core/src/config.ts`, still exported from `core/src/index.ts`, because
    `core/src/model/foam.ts` and `vscode/src/vscode/config.ts` use them.
  - `foamConfigFromVsCodeSettings` (in `vscode-settings.ts`) and its test
    `vscode/src/vscode/settings-defaults.test.ts`;
  - the `noteCreate` export in `core/src/scripting/index.ts`.
- Tests in files that stay: `core/src/config.test.ts` loses its
  `cascadeFoamConfig` cases and gets the tests of `ALWAYS_EXCLUDED` and
  `filesExcludeGlobs` from `core/src/vscode-settings.test.ts`;
  `core/src/commands/list.test.ts` loses the `listOrphans` and
  `listPlaceholders` cases (the `getOrphans` cases stay until item 8).
- Modify:
  - root `package.json` (scripts naming the packages), `.gitignore`,
    `.github/workflows/ci.yml`, `scripts/tag-release.js`,
    `.changeset/config.json` (`ignore` list), `AGENTS.md`,
    `.claude/skills/implement/SKILL.md`;
  - `vscode/esbuild.js`: the `cli` target, `copyGraphBundleForCli` and the
    comment pointing at `packages/foam-cli/esbuild.js` go.
- Run `yarn` to update `yarn.lock`.

#### 4. Lint command and rules (Delete / Modify)

- Delete `vscode/src/vscode/features/lint/commands.ts`,
  `core/src/lint/rule-missing-heading.ts`,
  `core/src/lint/rule-stale-definitions.ts`,
  `core/src/lint/generate-headings.ts`.
- Modify `core/src/lint/lint.ts`: the imports and re-exports of both rules go,
  and so do `lintNote`, `computeNoteEdits`, `lintWorkspace`,
  `WorkspaceLintResult` and `WikilinkDefinitionSetting`, whose only caller was
  `commands.ts`; `LintIssue` and its types stay. `lint.test.ts` keeps only the
  cases of what stays. Also `core/src/index.ts` (`missingHeadingRule`,
  `staleDefinitionsRule`, `generateHeading`, and the removed `lint.ts`
  functions), `vscode/src/lint/index.ts` (same names),
  `vscode/src/vscode/features/lint/index.ts` (the `commands.ts` import and
  call).
- `core/src/lint/lint.ts` (the `LintIssue` model),
  `vscode/src/lint/rule-check-links.ts` and
  `vscode/src/vscode/features/lint/wikilink-diagnostics.ts` stay: they are the
  link warnings while typing.
- Manifest: command `foam-vscode.lint`.
- **Why**: missing heading flags most Logseq pages, which rarely start with a
  heading; stale definitions belong to item 5. This item comes before item 5 because the rule imports item 5's code.

#### 5. Link reference definitions (Delete / Modify)

- Delete `core/src/lint/generate-link-references.ts`,
  `vscode/src/vscode/features/editing/update-wikilinks.ts` (the whole file:
  the definitions command and the on-save rewrite; link updates after a rename
  live in `note-rename-provider.ts` and stay).
  `vscode/src/vscode/features/preview/remove-wikilink-references.ts` stays:
  despite its name it does not hide definitions; it keeps `[[Page]]`
  rendering as a link when the page also holds a reference definition named
  `Page`.
- Modify `vscode/src/vscode/features/editing/index.ts` (import and
  registration), `core/src/index.ts` and `vscode/src/lint/index.ts`
  (`generateLinkReferences`), and the telemetry config snapshot.
- Setting `foam.edit.linkReferenceDefinitions`: the getter
  `getEditLinkReferenceDefinitions` goes from `IFoamConfig`,
  `DefaultFoamConfig` and `Config` in `core/src/config.ts` and from
  `VsCodeFoamConfig` in `vscode/src/vscode/config.ts`; its reads go from
  `vscode/src/test/suite.ts` and `vscode/src/test/support/vitest-setup.ts`.
- Manifest: command `foam-vscode.update-wikilink-definitions`; that setting.
- **Why**: it writes lines Logseq shows as stray text.

#### 6. Link-style conversion (Delete / Modify)

- Delete `vscode/src/vscode/features/editing/convert-links.ts`,
  `vscode/src/lint/convert-links-format.ts`.
- Modify `vscode/src/vscode/features/editing/index.ts`,
  `vscode/src/lint/index.ts`, and
  `vscode/src/vscode/features/navigation/link-completion.ts`, which uses
  `CONVERT_WIKILINK_TO_MDLINK`; that use goes, and so do the cases of
  `link-completion.spec.ts` that check it.
- Manifest: commands `foam-vscode.convert-wikilink-to-mdlink`,
  `foam-vscode.convert-mdlink-to-wikilink`.
- **Why**: Logseq treats only `[[Page]]` as a page reference.

#### 7. Foam templates (Delete / Modify)

- Delete `vscode/src/vscode/features/notes/create-note-from-template.ts`,
  `vscode/src/vscode/features/notes/create-new-template.ts`.
- Modify `vscode/src/vscode/features/notes/index.ts` (registration),
  `vscode/src/vscode/services/template-service.ts` (the "no templates"
  message loses its button that ran `foam-vscode.create-new-template`).
- Setting `foam.templates.folder`: getter `getTemplatesFolder` goes from
  `core/src/config.ts` and `vscode/src/vscode/config.ts`;
  `getTemplatesDir` in `core/src/templates/template-discovery.ts` uses the
  default folder `.foam/templates` as a constant until item 18 removes the
  file, and the overrides in `template-discovery.test.ts` go. Cases that set
  `templates.folder` in `template-service.spec.ts` and
  `daily-note-service.spec.ts` go, because a real VS Code rejects updates of
  an undeclared setting.
- Manifest: commands `foam-vscode.create-note-from-template`,
  `foam-vscode.create-new-template`; that setting.
- **Why**: Logseq templates (`template::` blocks, _Insert Template_) are the
  one template system.

#### 8. Notes and Orphans views (Delete / Modify)

- Delete `vscode/src/vscode/features/notes/notes-explorer.ts`,
  `vscode/src/vscode/features/notes/orphans.ts`, and `getOrphans` in
  `core/src/commands/list.ts` (its only caller is the Orphans view; the All
  Pages toggle counts references itself in `vscode/src/logseq/page-views.ts`).
- Modify `vscode/src/vscode/features/notes/index.ts`.
- Manifest: views `foam-vscode.notes-explorer`, `foam-vscode.orphans`, their
  `foam-vscode.views.notes-explorer.*` and `foam-vscode.views.orphans.*`
  commands, menus and `viewsWelcome`; setting `foam.orphans.exclude`.
- **Why**: All Pages, Namespaces and the orphan toggle cover them.

#### 9. HTML export (Delete / Modify)

- Delete `vscode/src/vscode/features/export-html-page/` (all files),
  `core/src/export/` (the site builder, used only by HTML export),
  `core/test/test-export-target.ts`, `core/src/commands/links.ts` (only
  `traverseGraph` is left, and HTML export is its only caller).
- Modify `vscode/src/vscode/features/index.ts`, `core/src/index.ts`.
- Manifest: command `foam-vscode.export-html-page` and its palette entry (its
  `config.foam.experimental` condition goes with it; the setting itself goes in
  item 12).
- This item comes before item 10 because `render-report.ts` passes query
  options.

#### 10. Smart Folders and Foam queries (Delete / Move / Modify)

- Move, before deleting the folder:
  - `core/src/query/render-context.ts` to `core/src/services/render-context.ts`
    (`RenderContext`, `createRenderContext`, still exported from core). It is
    the embed cycle guard: `wikilink-embed.ts` checks
    `renderContext.has(uri)` so `![[A]]` ↔ `![[B]]` does not recurse.
  - `escapeHtml` from `core/src/query/html.ts` to `core/src/utils/string.ts`,
    still exported; `wikilink-navigation.ts` uses it.
  - Their tests move with them (`render-context.test.ts` to
    `core/src/services/`, the `escapeHtml` cases to `string.test.ts`).
- Open Resource (`navigation/open-resource.ts`) stays, without its `filter`
  argument, the only user of `parseFilter` and `QueryFilter`: it opens by
  `uri`, as the hover links use it; the filter messages and the filter cases
  of `open-resource.spec.ts` go.
- Delete `vscode/src/vscode/features/smart-folders/` (all files),
  `vscode/src/vscode/features/preview/foam-query-options.ts`,
  `foam-query-renderer.ts`, `foam-query-renderer-web-extension.ts`, and the rest
  of `core/src/query/` (`dql.ts`, `html.ts`, `index.ts`, `js.ts`, `saved.ts`,
  `saved-store.ts`).
- Modify:
  - `vscode/src/vscode/features/index.ts` (registration);
  - `vscode/src/vscode/features/preview/foam-markdown-it.ts` (the query
    plugin goes; the render context stays for embeds);
  - `vscode/src/vscode/features/preview/index.ts` (the query options
    `isTrusted`, `toHref`, `onDidRender` go; `createRenderContext` and
    `getCurrentResource` stay for embeds);
  - `vscode/src/vscode/features/preview/wikilink-embed.ts` (imports from the
    new locations; the cycle check stays);
  - `vscode/esbuild.js` (the `foam-query-renderer` resolver plugin);
  - `core/src/index.ts`, `core/src/scripting/index.ts` (`renderJsQuery`);
  - `core/package.json`: the dependencies only the query code used (`jexl`,
    `@types/jexl`, `safe-regex2`), if `git grep` finds no other use.
- The existing embed-cycle cases in `wikilink-embed.spec.ts` ("warns instead
  of recursing when embedded notes embed each other" and the others) stay and
  must pass.
- Manifest: view `foam-vscode.smart-folders`, commands
  `foam-vscode.views.smart-folders.*`, its `viewsWelcome`.
- **Why**: Logseq's queries are the one query system; Foam's JavaScript query
  runner goes too.

#### 11. Go to Note (Delete / Modify)

- Delete `vscode/src/vscode/features/navigation/go-to-note.ts`,
  `vscode/src/go-to-note/` (`note-items.ts`, `note-recency.ts`), and
  `core/src/commands/workspace.ts` (its last callers were Go to Note and Smart
  Folders).
- Modify `vscode/src/vscode/features/navigation/index.ts`, `core/src/index.ts`.
- Random note (`open-random-note.ts`) stays.
- Manifest: command `foam-vscode.go-to-note`, keybinding `ctrl+alt+p`.
- **Why**: Search Pages and Blocks covers it.

#### 12. AI part (Delete / Modify)

- Delete `vscode/src/vscode/features/ai/`, `vscode/src/ai/`,
  `vscode/src/core/` (the shim that adds `embeddings` to `Foam`).
- Modify:
  - `vscode/src/vscode/features/index.ts` (the `ai` import and registration);
  - every import of `vscode/src/core/model/foam` now imports `Foam` from the
    core package;
  - `vscode/src/extension.ts`: `bootstrap` comes from the core package and is
    called without `embeddingProvider`; the `foam.experimental` check that
    creates the Ollama provider goes;
  - `vscode/src/test/foam-extension-test-host.ts`: the comment about
    embeddings goes.
- Manifest: commands `foam-vscode.show-similar-notes`,
  `foam-vscode.build-embeddings`; view `foam-vscode.related-notes`, its three
  `viewsWelcome` entries; context key `foam.relatedNotes.state`; setting
  `foam.experimental`.

#### 13. Telemetry stub (Delete / Modify)

- Delete `vscode/src/vscode/services/telemetry.ts`,
  `core/src/services/telemetry*`, `vscode/src/test/extension-telemetry-mock.ts`.
- Modify:
  - `vscode/src/extension.ts`: `initTelemetry`, `trackSession`,
    `trackNoteOpened`, `trackConfigSnapshot`, `trackWorkspaceStats` and the
    per-feature `telemetry` merge go;
  - `vscode/src/types.d.ts`: the `telemetry` field of `FoamFeatureResult`;
  - the remaining callers of `getTelemetry` and `instrumentTreeView`:
    `notes/connections.ts`, `notes/placeholders.ts`, `notes/create-note.ts`,
    `notes/index.ts`, `graph-webview/index.ts`,
    `navigation/open-random-note.ts`, `daily-notes/open-daily-note.ts`,
    `daily-notes/index.ts`, `tags/tags-explorer.ts` (all under
    `vscode/src/vscode/features/`);
  - `vscode/esbuild.js` and `vscode/vitest.config.mts`: the
    `__FOAM_VSCODE_VERSION__` and `__CORE_VERSION__` defines; the vitest alias
    for `@vscode/extension-telemetry`;
  - `core/src/index.ts`: the telemetry exports;
  - `vscode/package.json`: the `@vscode/extension-telemetry` dependency, if
    still listed.
- **Why**: it sends nothing today.

### Phase 1, step 3: one mode

#### 14. Tests run in a graph (Modify; one commit)

- Both test hosts get a graph, while the Foam branches still exist:
  - unit runs: `vscode/src/test/support/vitest-setup.ts` calls
    `setLogseqGraph(new LogseqGraph(root))` for the mock workspace root before
    the features start, and `TestFoam.bootstrap` in
    `vscode/src/test/vscode-mock.ts` passes `naming: graph` and the Logseq
    parser plugin, as `extension.ts` does;
  - the real VS Code host: `test-reset-workspace` in `vscode/package.json`
    also writes `.test-workspace/logseq/config.edn` with `{}`, and the
    cleanups in `vscode/src/test/suite.ts` and `cleanWorkspace()` in
    `test-utils-vscode.ts` keep the `logseq/` folder. Today's detection (first
    folder) then finds the graph.
- Every spec and test now runs in a graph. Rule: a case whose expectation
  still holds in a graph is kept, its names written the Logseq way where they
  appear; a case whose expectation can only hold on Foam's side (Foam's
  daily-note naming, path labels, Markdown links, templates, new-note
  folders) is deleted. The commit message lists the deleted cases per file.
- **Why first**: the next items remove Foam's side; tests have to be on the
  Logseq side before, so each later commit stays green.

#### 15. Foam branches in feature files (Modify; one commit per file)

- `requireLogseqGraph()` is added to `vscode/src/logseq/active-graph.ts`: it
  returns the graph, or throws "Lovs: no Logseq graph is loaded" (it cannot
  happen once features only start with a graph).
- In each file, every `getLogseqGraph()` check keeps only its Logseq side, using
  `requireLogseqGraph()`:
  - `vscode/src/vscode/features/editing/note-rename-provider.ts`;
  - `navigation/link-completion.ts`: label is the page title, format
    `[[wikilink]]`, no alias insertion, and `directoryMode` is `disabled` (a
    deliberate change, G4);
  - `notes/create-note.ts`, see below;
  - `daily-notes/daily-note-service.ts`;
  - `tags/index.ts`;
  - `tags/tag-completion.ts`.
- _Create New Page_ (`create-note.ts`):
  - `CreateNoteArgs` shrinks to `{ sourceLink?: Location<ResourceLink>;
title?: string }`. `CREATE_NOTE_COMMAND.forPlaceholder` takes only the
    source link; its callers `navigation-provider.ts` and `hover-provider.ts`
    follow, and so do `navigation-provider.spec.ts`, `hover-provider.spec.ts`
    and the `createNote` call in `vscode/src/logseq/logseq.test.ts`.
  - The hover on a link to a missing page shows one link, "Create page
    '<name>'" (today "Create note from template for '<file>'").
  - Behaviour, one test each in `create-note.spec.ts`: (a) with a source link,
    the link's text is the page name, as today in a graph; (b) with a title,
    that page; (c) otherwise an input box, prompt "Name of the new page",
    placeholder "e.g. Garden/Tomatoes", creates the page named; (d) cancel or
    an empty name does nothing; (e) when the page's file
    (`graph.uriForNewPage(name)`) exists, it opens; new pages are created the
    way `openOrCreatePage` creates them today.
- Helpers left without callers (Foam daily-note naming,
  `vscode/src/vscode/services/note-factory.ts`, `core/src/templates/`) are
  removed in item 18.

#### 16. One start path in `vscode/src/extension.ts` (Create / Modify)

- Create `vscode/src/logseq/graph-folder.ts` (no `vscode` import):
  `findGraphFolder<F>(folders: readonly F[], readConfig: (folder: F) =>
Promise<string | undefined>): Promise<{ folder: F; config: string } |
undefined>`. `readConfig` returns `undefined` when the folder has no
  `logseq/config.edn` and throws when it has one that cannot be read;
  `findGraphFolder` then throws `UnreadableGraphConfig` with `folder` and
  `cause`. Test `graph-folder.test.ts`: graph in the second of two folders;
  no graph; unreadable config.
- `vscode/src/logseq/active-graph.ts`: `detectLogseqGraph` calls it with
  `workspace.workspaceFolders` and a `readConfig` that calls
  `workspace.fs.stat` (`FileNotFound` → `undefined`; any other error is
  rethrown, so it counts as unreadable) and then `workspace.fs.readFile`. The
  `logseq.enable` check goes.
- `vscode/src/extension.ts`, `activate`:
  - No graph: log "No Logseq graph in this workspace; Lovs stays inactive." and
    return before `createMatcherAndDataStore`; no feature is registered and
    `logseq.active` is never set. `UnreadableGraphConfig`: an error notice
    "Lovs cannot read <folder>/logseq/config.edn: <cause>", then the same
    return.
  - The 5 branches on `graph` keep only the Logseq side: the exclude globs
    (`excludesOf`), the Logseq parser plugin, the parser cache variant,
    `directoryMode: 'disabled'` and `naming: graph`.
  - The roots and the file watchers use only the graph folder.
  - The watched settings list loses the misspelled `foam.files.noteExtensions`
    (item 17 removes the keys of the other removed settings).
- Only the graph folder is used everywhere else too; code reaches it through
  `requireLogseqGraph().root`:
  - `vscode/src/vscode/services/editor.ts`: `createMatcherAndDataStore` takes a
    `folders` parameter and gets `[graphFolder]`; `asAbsoluteWorkspaceUri`,
    `getWorkspaceDefaultScheme` and `isVirtualWorkspace` use the graph folder;
  - `vscode/src/vscode/services/vscode-variable-provider.ts`,
    `vscode/src/vscode/features/notes/placeholders.ts` and
    `vscode/src/vscode/utils/tree-views/grouped-resources-tree-data-provider.ts`
    use the graph folder instead of the first or every folder.
- Manifest: setting `logseq.enable`.

### Phase 1, step 4: settings

#### 17. Settings (Modify)

Files: `vscode/package.json`, `core/src/config.ts` (`IFoamConfig`,
`DefaultFoamConfig`, `Config`), `vscode/src/vscode/config.ts`
(`VsCodeFoamConfig`), and the readers named below.

- **Stay, renamed in phase 2:** `foam.files.exclude`, `foam.files.include`,
  `foam.files.attachmentExtensions`, `foam.links.sync.enable`,
  `foam.links.hover.enable`, `foam.footnotes.enable`,
  `foam.dateSnippets.afterCompletion`, `foam.placeholders.exclude`,
  `foam.graph.style`, `foam.graph.views`, `foam.graph.onStartup`,
  `foam.graph.navigateToPreview`, `foam.logging.level`,
  `logseq.timestamp.format`, `logseq.pomodoro.workMinutes`,
  `logseq.pomodoro.breakMinutes`, `logseq.outliner`, `logseq.livePreview`.
- **Gone in earlier items:** `foam.edit.linkReferenceDefinitions` (5),
  `foam.templates.folder` (7), `foam.orphans.exclude` (8),
  `foam.experimental` (12), `logseq.enable` (16).
- **Go here.** Each getter goes from `IFoamConfig`, `DefaultFoamConfig`,
  `Config` and `VsCodeFoamConfig`; readers that remain use the value shown:

  | Setting                           | Getter                                                    | Remaining readers and value                                                    |
  | --------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------ |
  | `foam.supportedLanguages`         | (read by key)                                             | `editor.ts` (two reads): `['markdown']`                                        |
  | `foam.files.notesExtensions`      | `getNotesExtensions`                                      | `extension.ts`: `[PAGE_EXTENSION]`                                             |
  | `foam.files.defaultNoteExtension` | `getDefaultNoteExtension`                                 | `extension.ts`: `PAGE_EXTENSION`                                               |
  | `foam.files.newNotePath`          | `getNewNotePath`                                          | none left after item 15                                                        |
  | `foam.dateLocale`                 | `getDateLocale`                                           | none left after item 15                                                        |
  | `foam.completion.label`           | `getCompletionLabel`                                      | none left after item 15                                                        |
  | `foam.completion.linkFormat`      | `getCompletionLinkFormat`                                 | none left after item 15                                                        |
  | `foam.completion.useAlias`        | `getCompletionUseAlias`                                   | none left after item 15                                                        |
  | `foam.links.directory.mode`       | `getLinksDirectoryMode`                                   | `link-completion.ts`, `preview/index.ts`: `'disabled'` (deliberate change, G4) |
  | `foam.preview.embedNoteType`      | `getPreviewEmbedNoteType`                                 | `preview/index.ts` (reads it by key): `'full-card'` (today's default)          |
  | `foam.openDailyNote.*` (5)        | `getLegacyDailyNoteSettings`, `getOpenDailyNoteOnStartup` | none; see the new setting below                                                |

- The watched settings list in `extension.ts` loses the keys of all removed
  settings.
- `PAGE_EXTENSION = '.md'` is exported from `core/src/logseq/graph.ts` and
  replaces its three literal `'.md'` uses there.
- `wikilink-embed.spec.ts` and `embed-math.spec.ts` cases that set another
  default embed type use the per-embed modifier instead (for example
  `content-card![[note]]`), with the same expectation.
- **New:** `lovs.journal.openOnStartup` (boolean, default `true`), declared in
  the manifest with its final name, read in
  `vscode/src/vscode/features/daily-notes/open-daily-note.ts` with
  `workspace.getConfiguration('lovs').get('journal.openOnStartup', true)`.
  Test: the journal opens on start by default and not when it is `false`.
  `vitest-setup.ts` sets it to `false` for the shared feature start-up, so
  only that test opens the journal.

### Phase 1, step 5: leftovers

#### 18. Unused code (Delete)

- The `@foam/core/scripting` subpath goes (`TemplateLoader`,
  `resolveDailyNote` are its last exports): `core/src/scripting/`, its
  `exports` entry in `core/package.json`, the aliases for it in
  `vscode/vitest.config.mts` and `vscode/vitest.bench.config.ts`, the comment
  about it in `core/src/index.ts`, and its paragraph in `AGENTS.md`.
- Candidates, each deleted when `git grep` finds no use of its exports outside
  itself and its tests: `core/src/templates/`,
  `core/src/utils/template-frontmatter-parser.ts`,
  `core/src/services/note-creation-flow.ts`,
  `vscode/src/vscode/services/note-factory.ts`,
  `vscode/src/vscode/services/template-service.ts`,
  `vscode/src/vscode/services/vscode-variable-provider.ts`.
- Then `npx --yes knip@5 --include files,exports,dependencies` from the root, with no
  config committed. Each finding is deleted by the same rule, or kept with its
  reason in the commit message.
- `capabilities.untrustedWorkspaces.description` in `vscode/package.json` is
  rewritten without JavaScript queries and templates.

### Phase 2: one name, one sidebar, Lovs' own texts

Phase 2 starts only after Leonard has searched the VS Code Marketplace for
"Lovs" (Open Questions).

#### 19. `scripts/foam-name-map.json`, `scripts/apply-name-map.mjs` (Create)

- **Type / Scope**: data file and script, kept. This commit changes nothing
  else.
- **The map** is a JSON array of `{ "kind": "...", "old": "...", "new": "..." }`.
  It is written once at the start of phase 2 and kept by hand. Kinds and how
  each matches:
  - `command`, `setting`, `view`, `context`, `state`, `color`: matched as a
    whole name: the character before is not one of `A-Z a-z 0-9 _ . - / :`
    and the character after is not one of `A-Z a-z 0-9 _ . - / :`.
  - `snippet`: matched as plain text, for names built at runtime and for
    contexts the whole-name rule cannot see.
  - `folder`, `package`: added in phase 3 (item 28); `folder` matches
    `packages/<old>/`, `package` matches `<old>` followed by a quote, backtick
    or `/`.
- **Contents:**
  - every command, setting, view and contributed colour in
    `vscode/package.json`; every context key, including the `ContextMemento`
    keys built in code (`foam-vscode.views.connections.show` and `.include`,
    `foam-vscode.views.tags-explorer.show` and `.group-by`,
    `foam-vscode.views.placeholders.show` and `.group-by`); every tree item
    `contextValue` used in `viewItem ==` conditions (such as
    `foam.resource`); and every command registered in code but not declared
    (`foam-vscode.open-dated-note`, `foam-vscode.show-whats-new`,
    `logseq.block-refs.add-id`, `foam:compute-identifier`,
    `foam:replace-text`). Found with `git grep` for `registerCommand`,
    `setContext`, `ContextMemento`, `contextValue` and the manifest's
    `colors`. Rule: prefixes `foam-vscode.`, `foam.`, `logseq.`, `foam:`
    become `lovs.` (`lovs:` for the `foam:` commands); the one exception is the
    view `foam-vscode.tags-explorer` → `lovs.tags`. A name that is both a
    command and a state key (`logseq.pages.sort`) has one row.
  - stored state keys, found with `git grep` for `globalState`,
    `workspaceState` and `ContextMemento`: `foam.whatsNew.lastSeen`,
    `foam.graph.viewState`, `foam.links.sync.markdownLinkNotificationShown`,
    `logseq.recentPages`, and `foam-cache-version` → `lovs-cache-version`.
  - The graph webview's panel type `foam-graph` is renamed by snippets, not by
    a whole-name row, because graph-view's custom element is also called
    `foam-graph` and keeps its name: `GRAPH_VIEW_TYPE = 'foam-graph'`,
    `onWebviewPanel:foam-graph` and `viewType: 'foam-graph'` (in
    `editor.spec.ts`), each with `lovs-graph`. The UI tests' `webview('foam-graph')`
    keeps its name: it looks for the custom element inside the webview.
    `command:foam-vscode.` → `command:lovs.` renames the command links that
    the specs expect in hovers.
  - snippets: `` `foam-vscode.views.${ `` → `` `lovs.views.${ ``;
    `` `logseq.${ `` → `` `lovs.${ ``; `` `foam.${ `` → `` `lovs.${ ``;
    `'foam.' +` → `'lovs.' +`; `config.foam.` → `config.lovs.`;
    `config.logseq.` → `config.lovs.`; every `getConfiguration('foam…')` and
    `getConfiguration('logseq…')` literal found by `git grep`, with `lovs`.
  - The view container `logseq` is not in the map: the bare word is also the
    graph folder (`logseq/config.edn`) and the parser plugin's name. Item 21
    renames it by hand.
- **The script:** `node scripts/apply-name-map.mjs` rewrites the files tracked
  by Git under `packages/foam-core/src/`, `packages/foam-core/test/`,
  `packages/foam-vscode/src/` and `packages/foam-vscode/package.json` (not
  graph-view, test data, changelogs or docs);
  `node scripts/apply-name-map.mjs --patch <file>` rewrites a patch file
  instead. Rows are applied longest `old` first. Running it twice changes
  nothing the second time.
- `docs/dev/foam-updates.md` explains both uses.

#### 20. Run the name script (Modify, generated)

- One commit holding only the output of `node scripts/apply-name-map.mjs`.
  Builds and passes on its own. If phase 2 has to be redone (rollback),
  running the script again reproduces this commit.

#### 21. Manifest and texts by hand (Modify)

- `vscode/package.json`:
  - `name` `lovs`, `displayName` `Lovs`, `description` "Logseq loves VS Code";
    scripts use `lovs-<version>.vsix`. (`repository`, `bugs` and `homepage`
    change with the repository rename, item 29.)
  - The view container `logseq` becomes `lovs`, titled "Lovs", in
    `viewsContainers` and as the key in `views`.
  - Every command gets `category` "Lovs", and its title loses the "Foam: " or
    "Logseq: " prefix. Foam titles change as follows: Create New Note →
    Create New Page; Open Today's Note → Open Today's Journal; Open Daily Note
    → Open Journal for Date; Open Random Note → Open Random Page; Set Log
    Level, Show Graph, Open Resource, Search Tag, Rename Tag and Move Cursor
    After Completion keep their words.
  - Every declared command has a `commandPalette` entry: `when: false` for
    commands that take arguments from a menu, a link or code (the
    `lovs.views.*` commands, `lovs.open-resource`,
    `lovs.completion-move-cursor`, `lovs.rename-tag`), `when: lovs.active`
    for all others. The entry for the undeclared `lovs.block-refs.add-id`,
    which only a code action runs, goes.
  - `lovs.active` goes into the `when` of every view, every keybinding and
    every menu entry that can show outside a Lovs view; entries limited with
    `view == lovs.…` need nothing more.
- The same commit changes `yarn workspace loam-next` to `yarn workspace lovs`
  in `.github/workflows/ci.yml`, `release.yml`, `ui-tests.yml`,
  `.vscode/tasks.json` and the root `package.json` scripts, and
  `loam-next-$VERSION.vsix` to `lovs-$VERSION.vsix` in `release.yml`, so CI
  and the Release workflow keep working.
- UI tests follow the new titles: `vscode/src/test/ui/vscode-window.ts` runs
  "Lovs: Search Pages and Blocks" and "Lovs: Show Graph" and reads the "Lovs"
  output channel; the `*.ui.ts` files use the new titles.
- User-visible texts in kept code say Lovs instead of Foam:
  - `vscode/src/vscode/services/logging.ts`: output channel "Lovs" (today
    "Foam"), prefix "Lovs: " (today "Foam Logging: ");
  - `graph-webview/index.ts`: panel title "Lovs Graph" (the panel serializer
    recognises the panel by this title, so both use the one constant);
  - `vscode/src/vscode/utils/vsc-utils.ts`: `diagnostic.source` "Lovs";
  - the command titles written in code (`OPEN_COMMAND`, `rename-tag.ts`,
    `search-tag.ts`, `link-completion.ts`): the same titles as the manifest;
  - the messages in `extension.ts`, `open-resource.ts` ("No page matches…")
    and `refactor.ts` that name Foam;
  - `contextualTitle` "Lovs" on the moved views; the `viewsWelcome` texts of
    kept views say "page" and Logseq terms (the Tag Explorer text no longer
    mentions front matter).
  - Check: `git grep -n -e "'Foam" -e '"Foam' -e '`Foam' --
    packages/foam-vscode/src ':!_.test.ts' ':!_.spec.ts'` finds no string
    literal starting with "Foam". Comments and identifiers keep the name.

#### 22. Sidebar (Create / Modify / Delete)

- Create `vscode/assets/icon/lovs-activity.svg`: the sprout-on-soil icon as a
  single-colour 24×24 outline, as VS Code recommends for the Activity Bar; the
  `lovs` container uses it. (After phase 2, both icons were redrawn as a heart
  heading a Logseq outline; the designs considered are in
  `docs/designs/icon-alternatives/`.) Delete `vscode/assets/logseq-views.svg`.
- Search keeps `ctrl+alt+k` (Leonard, 2026-12-20); `ctrl+alt+p` stays unused.
- The views `lovs.connections`, `lovs.tags` and `lovs.placeholders` move from
  the `explorer` container to `lovs`.
- Order and defaults: Calendar, Agenda, Linked References (open);
  Connections, Namespaces, All Pages, Tag Explorer, Placeholders
  (`"visibility": "collapsed"`).
- Title buttons (`view/title`, group `navigation`) on Calendar, Agenda and
  Linked References, because VS Code shows a view's buttons only in its own
  header and has no title menu for a whole container: `lovs.search`
  (`$(search)`), `lovs.open-daily-note` (`$(calendar)`), `lovs.create-note`
  (`$(new-file)`), `lovs.show-graph` (`$(type-hierarchy)`); each command gets
  that `icon`.
- `vscode/src/test/ui/vscode-window.ts` waits for the Connections view in the
  Lovs sidebar instead of the Explorer.
- UI test in `vscode/src/logseq/sidebar.ui.ts`: the Lovs icon opens the
  sidebar with Calendar, Agenda and Linked References open; after collapsing
  Calendar, hovering the Agenda header shows the four buttons.

#### 23. Notice next to Foam or Loam (Create / Modify)

- Create `vscode/src/logseq/other-extensions.ts`: `otherExtensionNotice(
isEnabled: (id: string) => boolean, dismissed: boolean): { message: string;
ids: string[] } | undefined` returns nothing when dismissed or when neither
  `foam.foam-vscode` nor `ciceroisback.loam` is enabled. Message: "<Names>
  <is/are> enabled in this workspace, so completion, hovers and link warnings
  appear twice. Disable <it/them> for this workspace in the Extensions view."
  (<Names> is "Foam", "Loam" or "Foam and Loam".) Buttons: "Show in
  Extensions", which runs `workbench.extensions.search` with `@id:` and the
  IDs, and "Don't show again".
- `vscode/src/extension.ts`: the hard stop goes, with its comment. At the end
  of `activate`, after a graph was found, it calls the function with
  `id => extensions.getExtension(id) !== undefined` (which returns only
  enabled extensions) and the workspace state key
  `lovs.otherExtensionNotice.dismissed`; "Don't show again" sets the key.
- Test `other-extensions.test.ts`: Foam enabled, Loam enabled, both enabled
  (one message naming both), dismissed (none), neither (none).

#### 24. `vscode/src/names.test.ts` (Create)

- **Type / Scope**: unit test, permanent (G11). It fails when:
  - a command, setting, view, view container, colour, context key or
    activation event in the manifest, or a `new` value in the name map, does
    not start with `lovs`;
  - a command has no category "Lovs", has no `commandPalette` entry, or has a
    title starting with "Foam:" or "Logseq:";
  - a view, keybinding or menu entry not limited to a Lovs view lacks
    `lovs.active` in its `when`, unless its `when` is `false`;
  - a `when` uses `config.foam.` or `config.logseq.`;
  - a menu entry or keybinding names a command the manifest does not declare;
  - a declared setting is not read. For a setting `lovs.` + `s1.….sn`, read
    means that one file in `vscode/src` (tests excluded) holds a quoted
    literal (single or double quotes) equal to the whole name, or to
    `s1.….sn`, or, for some split, both `lovs.s1.….si` and `si+1.….sn`
    (`lovs.outliner` is read by `'lovs'` with `'outliner'`). An allowlist in
    the test holds keys read in another way;
  - two rows of the name map have the same `new` value (the only collision
    check);
  - a file in `vscode/src` (tests excluded) holds a string literal that
    starts with `foam.`, `logseq.`, `foam:` or `foam-vscode.` (a single
    quote, double quote or backtick directly before it), apart from
    `foam.foam-vscode` in `other-extensions.ts`.

#### 25. What's New (Modify)

- `vscode/src/vscode/features/whats-new.ts` is registered in
  `vscode/src/vscode/features/index.ts` (today only its spec imports it, so
  the notice never shows); its texts say Lovs.
- `vscode/WHATS_NEW.md`: rewritten for Lovs 0.5.0. `vscode/.vscodeignore` stops
  excluding it.

#### 26. Credits and licence (Modify)

- `LICENSE`, `vscode/LICENSE`: add "Copyright 2026 - present leonard-u" after
  Foam's notice.
- `README.md` and `vscode/README.md`: titles "Lovs"; the credit line becomes
  "Built on [Foam](https://github.com/foambubble/foam) by Jani Eväkallio and
  contributors, and inspired by [Loam](https://github.com/CiceroIsBack/loam) by
  CiceroIsBack. Not affiliated with Logseq, Foam or Loam." The licence line
  in `vscode/README.md` ("Copyright of Foam and Loam remains with their
  authors") becomes "MIT. Foam's copyright remains with its authors; see the
  LICENSE file." (no Loam code is included); screenshot links point to
  `lovs-*.png`.

#### 27. Screenshots and release title (Modify / Delete)

- `.github/workflows/ui-tests.yml`: the `cp` step names screenshots
  `lovs-*.png`. `.github/workflows/release.yml`: release title "Lovs
  $VERSION".
- Delete `vscode/assets/screenshots/loam-next-*.png`. When phase 2 lands on
  `main`, the change to `ui-tests.yml` triggers it, which commits the
  `lovs-*.png` the READMEs link to.

### Phase 3: layout

#### 28. Folders, package names and imports (Move / Modify; one commit)

- `git mv packages/foam-core packages/core`,
  `git mv packages/foam-vscode packages/vscode`,
  `git mv packages/foam-graph packages/graph-view`; then `yarn`.
- Package names: `@lovs/core` (`packages/core/package.json`, which gets
  `"private": true`; the others have it), `@lovs/graph-view`, and the
  `devDependencies` of `packages/vscode/package.json`.
- `scripts/foam-name-map.json` gains the `folder` rows (`foam-core` → `core`,
  `foam-vscode` → `vscode`, `foam-graph` → `graph-view`, each written with its
  `packages/` prefix so the extension ID `foam.foam-vscode` and the
  `<foam-graph>` element keep their names) and the `package`
  rows (`@foam/core` → `@lovs/core`, `@foam/graph-view` →
  `@lovs/graph-view`); running the script rewrites the imports in source and
  tests.
- By hand, every other file that names the old folders or packages, as found
  on 2026-12-20 with `git grep -l -e foam-core -e foam-vscode -e foam-graph
-e @foam/` outside source:
  - `.github/workflows/ci.yml`, `foam-updates.yml`, `release.yml`,
    `ui-tests.yml`; `.gitignore` (`static/dataviz`); `.vscode/launch.json`,
    `settings.json`, `tasks.json`; root `package.json`; `scripts/tag-release.js`;
    `scripts/perf/gate.mjs` (comment);
  - `packages/core/.oxlintrc.json`, `check-bundle.js`,
    `types/host-globals.d.ts`;
  - `packages/graph-view/build.cjs` (writes to `../vscode/static/dataviz`);
  - `packages/vscode/__mocks__/vscode.ts`, `esbuild.js`, `release.js`,
    `vitest.bench.config.ts`, `vitest.config.mts`, and the `watch` and
    `build:webview` scripts in its `package.json`;
  - Markdown: `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, both READMEs (image
    URLs), `packages/*/README.md`, `.claude/**`, `docs/dev/*.md` (except the
    paths in `docs/dev/foam-updates.md` that refer to Foam's own repository).
- Delete `packages/core/release.js` (it publishes core to npm; core is private
  now) and its `release` script.
- `docs/dev/foam-updates.md`: the recipe for a Foam fix: save Foam's patch,
  run `node scripts/apply-name-map.mjs --patch <file>`, then `git apply`; a
  rewritten patch has no shared history with Lovs' files, so it applies
  without three-way merging, and a patch that does not apply is ported by
  hand. Reviewed and tested like any fix.
- Check: the same `git grep` finds nothing outside `docs/`, `specs/`,
  changelogs, the name map and this design document (`docs/` and `specs/`
  are replaced in phase 4), apart from names that are not folders or
  packages: Foam's extension ID, the `<foam-graph>` and `<foam-graph-canvas>`
  elements, links into Foam's repository, the changeset fragments (phase 4)
  and the names test's patterns for old names.

#### 29. Repository rename (Leonard, then Modify)

- Leonard renames `leonard-u/loam-next` to `leonard-u/lovs` on GitHub.
- Then `git remote set-url origin https://github.com/leonard-u/lovs.git`;
  every `leonard-u/loam-next` link in the repository changes, including
  `repository`, `bugs` and `homepage` in `packages/vscode/package.json`; and
  Leonard updates the Trusted Publishing rules to the new name.

### Phase 4: benchmarks, documentation, tooling, release

#### 30. Benchmarks for the Logseq layer (Create / Modify)

- `packages/core/test/test-utils.ts` (Modify): add
  `createLogseqTestGraph(pages: number): { root: URI; graph: LogseqGraph;
dataStore: InMemoryDataStore; texts: Map<string, string> }`. It builds
  `pages` page files, a fifth of them journals, with nested blocks, tasks,
  tags, properties, block references and namespaces, deterministic (no
  randomness), held in `texts` (path → text) and in the data store. It lives
  in `test-utils.ts` because that is what `@lovs/core/test` exports, so the
  extension's benchmark can use it too. `writeLogseqTestGraph(pages: number,
dir: string)` next to it writes the same files to disk, for the manual
  check before 0.5.0.
- Benchmarks; each group title carries the marker the perf gate needs, and
  each bench is named `<N> <unit>`:
  - `packages/core/src/logseq/blocks.bench.ts`, group "parseBlocks all pages
    [linear]": `parseBlocks` on every text, for 500, 1000, 2000 and 4000
    pages;
  - `packages/core/src/logseq/preview.bench.ts`, group "live preview of one
    page [linear]": `parseBlocks` on the page plus `previewSpans` on every
    line, what live preview does on each selection change, for pages of 250,
    500, 1000 and 2000 lines built by repeating a block with two nested
    children, a task, a property, a tag and a block reference;
  - `packages/core/src/logseq/fuzzy.bench.ts`, group "search all names and
    blocks [linear]": `fuzzyScore` of the query "garden" against every page
    name and block text, for 500, 1000, 2000 and 4000 pages;
  - `packages/vscode/src/logseq/block-index.bench.ts`, group "block index
    build [linear]": `bootstrap` from `@lovs/core` with `roots: [root]`, the
    graph's data store and the Logseq parser plugin as `extension.ts` passes
    it, then building a `BlockIndex`, for 500, 1000, 2000 and 4000 pages. It
    imports no `vscode`, so it runs in the extension's existing bench setup.
- `.github/workflows/ci.yml`: bump `PERF_CACHE_VERSION`, because CI compares
  only benchmarks already in its stored baseline and reseeds the baseline only
  when that version changes.

#### 31. `docs/user/` (Delete and Create)

- Delete Foam's user docs (`docs/user/**`) and `docs/.vscode/`.
- Create `docs/user/getting-started.md` (install, open a graph, only the graph
  folder is loaded, the notice next to Foam or Loam),
  `docs/user/features.md`, `docs/user/settings.md`; the READMEs link to them.

#### 32. `docs/dev/` (Delete / Create / Modify)

- Keep `testing-conventions.md` and `foam-updates.md`.
- Delete `releasing-foam.md`, `code-of-conduct.md`, `contribution-guide.md`,
  `devcontainers.md` and `design/`; fix links to them in `CONTRIBUTING.md`
  and `AGENTS.md`.
- Create `docs/dev/releasing.md`: the Release workflow, writing
  `packages/vscode/CHANGELOG.md` and `WHATS_NEW.md`, Trusted Publishing for
  both stores.

#### 33. Tooling (Delete / Modify)

- Delete the `specs/` folders of Foam features (all except
  `specs/README.md`), `.changeset/`, `.claude/commands/update-changelog.md`,
  and the changeset scripts and dependencies in root `package.json`.
- Modify `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, `README.md` for the new
  layout.

#### 34. Note to CiceroIsBack (Create, not committed)

- `.agent/cicero-note.md`: a short message to Loam's author about Lovs, asking
  how they would like to be credited. Leonard reviews and posts it; nothing is
  posted from the session.

#### 35. Release (Modify)

- `packages/vscode/package.json` version `0.5.0`;
  `packages/vscode/CHANGELOG.md` entry listing removed features and renamed
  commands and settings.
- Publishing uses Trusted Publishing for both stores, as
  `packages/vscode/release.js` and the `publish:vscode` (`vsce publish
--oidc`) script already do. `publish:openvsx` gets ovsx's
  `--trusted-publishing` flag.
- `.github/workflows/release.yml`: a boolean input `publish` (default
  `false`). When `true`, a second job runs after the GitHub release, with
  `permissions: id-token: write`: check out, set up Node from `.nvmrc`,
  `yarn --frozen-lockfile`, then `yarn workspace lovs release` (which cleans,
  builds, packages and uploads to both stores). When the workflow's
  `prerelease` input is `true`, `release.js` passes `--pre-release` to both
  uploads.
- The real publisher replaces `loam-next-dev` in the manifest once Leonard
  has it; until then the `publish` input stays `false`.

### Verification Plan

- **Before every commit**: `yarn build`, the extension's `compile` script,
  `yarn test:unit` and `yarn lint`. CI adds the spelling check (`typos`).
- **E2E/Integration**: CI's real-VS-Code run (`yarn test:e2e`) and the UI
  tests (`ui-tests.yml`) on every step pushed to a `restructure/**` branch.
  At the end of each phase, Leonard compares the workflow's screenshot
  artifact with the screenshots on `main`; they differ only by the changes
  listed in G4.
- **Names**: `names.test.ts` (item 24) passes from phase 2 on and stays.
- **Benchmarks**: `yarn bench` includes block parsing, live preview, search
  matching and the block index from phase 4 on (item 30).
- **Not runnable in the cloud sandbox where this is implemented:** the
  real-VS-Code and UI tests need a VS Code download, which the sandbox cannot
  make. They run in CI on each pushed step, and on Leonard's machine when
  Leonard wants them earlier.
- **Before phase 2**: Leonard has searched the VS Code Marketplace for "Lovs"
  and found no extension with that display name (Open Questions).
- **Checks before 0.5.0**:
  - Leonard uses the build on the real graph on Windows (graph committed to
    Git or backed up first): journal, templates, queries, block references,
    rename, line endings and paths.
  - Once, by hand: a graph of 4,000 pages written with
    `writeLogseqTestGraph` opened in VS Code; the times for opening, a
    search and moving the cursor in a long page are recorded in the release
    notes. No pass mark: the benchmarks guard regressions.
  - Keyboard shortcuts: every Lovs default compared with VS Code's own
    defaults on Windows; clashes changed or documented.
  - Lovs and the Logseq app open on the same graph: a change in either
    appears in the other.

---

_Drafted with EGM_
