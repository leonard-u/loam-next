# Contributing to Lovs

Bug reports, ideas and code are welcome. Please use the [issue forms](https://github.com/leonard-u/lovs/issues/new/choose) for bugs and feature requests.

## Set up

You need [Node.js 22](https://nodejs.org/) (`.nvmrc` selects it if you use nvm) and [Yarn 1](https://classic.yarnpkg.com/).

1. Fork the repository and clone your fork.
2. In the repository folder, run `yarn install`, then `yarn build`.
3. Open the folder in VS Code and press `F5` to start a VS Code window with the extension loaded.

## Where the code is

- `packages/core` (`@lovs/core`): the platform-agnostic core. Logseq support without VS Code is in `src/logseq` (page names, dates, blocks, queries, tables, templates, outliner).
- `packages/vscode` (`lovs`): the extension. Its Logseq features are in `src/logseq` (commands, sidebar views, editor features).
- `packages/graph-view` (`@lovs/graph-view`): the graph webview.

Much of the code comes from Foam. [docs/dev/foam-updates.md](docs/dev/foam-updates.md) says how fixes from newer Foam releases are brought over.

## Tests and checks

- `yarn test:unit` runs the fast tests; `yarn test` adds the tests in a real VS Code. [docs/dev/testing-conventions.md](docs/dev/testing-conventions.md) says which kind of test goes where.
- `yarn lint` runs the linter; Prettier formats the code with the settings in `package.json`.
- A bug fix starts with a test that fails without it.

## Pull requests

Keep a pull request to one change, describe what it changes and why, and include tests for new behaviour. A new feature or setting also goes into the [user docs](docs/user/). Leave `packages/vscode/CHANGELOG.md` alone; it is written at release time. Contributions are licensed under the MIT license of this repository.
