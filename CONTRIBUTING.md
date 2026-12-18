# Contributing to Loam Next

Bug reports, ideas and code are welcome. Please use the [issue forms](https://github.com/leonard-u/loam-next/issues/new/choose) for bugs and feature requests.

## Set up

You need [Node.js 22](https://nodejs.org/) (`.nvmrc` selects it if you use nvm) and [Yarn 1](https://classic.yarnpkg.com/).

1. Fork the repository and clone your fork.
2. In the repository folder, run `yarn install`, then `yarn build`.
3. Open the folder in VS Code and press `F5` to start a VS Code window with the extension loaded.

## Where the code is

Loam Next keeps Foam's layout, so that changes from Foam can still be merged.

- `packages/foam-core/src/logseq`: Logseq support without VS Code (page names, dates, blocks, queries, tables, templates, outliner).
- `packages/foam-vscode/src/logseq`: the VS Code side (commands, sidebar views, editor features).
- Everything else is Foam, with small hooks for Logseq.

## Tests and checks

- `yarn workspace @foam/core test` and `yarn workspace foam-vscode test:unit` run the tests.
- `yarn lint` runs the linter; Prettier formats the code with the settings in `package.json`.
- A bug fix starts with a test that fails without it.

## Pull requests

Keep a pull request to one change, describe what it changes and why, and include tests for new behaviour. Contributions are licensed under the MIT license of this repository.
