# Lovs

Work on a Logseq graph of Markdown files in VS Code: pages and namespaces, journals, tasks, queries, templates, an agenda and calendar, outliner keys and a live preview.

Built on [Foam](https://github.com/foambubble/foam) by Jani Eväkallio and contributors, and inspired by [Loam](https://github.com/CiceroIsBack/loam) by CiceroIsBack. Not affiliated with Logseq, Foam or Loam.

![A journal with the live preview, the calendar and the agenda](https://raw.githubusercontent.com/leonard-u/lovs/main/packages/vscode/assets/screenshots/lovs-journal.png)

To get started, see [docs/user/getting-started.md](docs/user/getting-started.md). [Features](docs/user/features.md) and [settings](docs/user/settings.md) have their own pages; [packages/vscode/README.md](packages/vscode/README.md) is the Marketplace page, with the known limits.

## Layout

Lovs started as a fork of Foam. Fixes from newer Foam releases are brought over by hand: [docs/dev/foam-updates.md](docs/dev/foam-updates.md).

| Folder | What is in it |
|---|---|
| `packages/core` | `@lovs/core`, the platform-agnostic core; Logseq support is in `src/logseq` |
| `packages/vscode` | `lovs`, the extension; its Logseq features are in `src/logseq` |
| `packages/graph-view` | `@lovs/graph-view`, the graph drawn in a webview |
| `docs/user`, `docs/dev` | Guides for users and for contributors |
| `docs/designs` | Designs, such as the restructure from Loam Next to Lovs |

## Build

Needs Node.js and Yarn 1.

```powershell
yarn install
yarn build
yarn workspace lovs package
```

Tests: `yarn test:unit` for the fast tests, `yarn test` for all of them. More in [CONTRIBUTING.md](CONTRIBUTING.md).

Releases: [docs/dev/releasing.md](docs/dev/releasing.md).

## License

MIT, see [LICENSE](LICENSE). Foam's copyright remains with its authors.
