# Loam Next

Work on a Logseq graph of Markdown files in VS Code: pages and namespaces, journals, tasks, queries, templates, an agenda and calendar, outliner keys and a live preview.

Built on [Foam](https://github.com/foambubble/foam) and a successor in spirit to [Loam](https://github.com/CiceroIsBack/loam). Not affiliated with Logseq, Foam or Loam.

What the extension does, and its limits: [packages/foam-vscode/README.md](packages/foam-vscode/README.md).

## Layout

The repository keeps Foam's structure, so that changes from Foam can still be merged.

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
npx @vscode/vsce package --yarn --allow-missing-repository
```

Tests: `yarn test` in `packages/foam-core` and `packages/foam-vscode`.

## License

MIT, see [LICENSE](LICENSE). Foam's copyright remains with its authors.
