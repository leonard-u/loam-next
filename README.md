# Lovs

Work on a Logseq graph of Markdown files in VS Code: pages and namespaces, journals, tasks, queries, templates, an agenda and calendar, outliner keys and a live preview.

Built on [Foam](https://github.com/foambubble/foam) by Jani Eväkallio and contributors, and inspired by [Loam](https://github.com/CiceroIsBack/loam) by CiceroIsBack. Not affiliated with Logseq, Foam or Loam.

![A journal with the live preview, the calendar and the agenda](https://raw.githubusercontent.com/leonard-u/loam-next/main/packages/foam-vscode/assets/screenshots/lovs-journal.png)

What the extension does, and its limits: [packages/foam-vscode/README.md](packages/foam-vscode/README.md).

## Layout

The repository still has Foam's structure. Fixes from newer Foam releases are brought over by hand: [docs/dev/foam-updates.md](docs/dev/foam-updates.md).

| Folder | What is in it |
|---|---|
| `packages/foam-core/src/logseq` | Logseq support without VS Code: page names, dates, blocks, queries, tables, templates, outliner |
| `packages/foam-vscode/src/logseq` | The VS Code side: commands, sidebar views, editor features |
| Everything else | Foam, with small hooks for Logseq and its telemetry removed |

## Build

Needs Node.js and Yarn 1.

```powershell
yarn install
yarn build
cd packages/foam-vscode
yarn package
```

Tests: `yarn test` in `packages/foam-core` and `packages/foam-vscode`.

Releases: Actions → Release → Run workflow builds, tests and publishes the `.vsix` for the version in `packages/foam-vscode/package.json`.

## License

MIT, see [LICENSE](LICENSE). Foam's copyright remains with its authors.
