# @lovs/graph-view

Graph visualization web component for Lovs, taken over from [Foam](https://foam.md), built with [Lit](https://lit.dev) and [force-graph](https://github.com/vasturiano/force-graph).

Bundled for use inside the extension's graph webview.

## What's inside

- **`<foam-graph>` web component** — interactive force-directed graph of notes and connections
- **Protocol** — shared message types (`GraphData`, `NodeInfo`, `StyleConfig`, …) for communication between the extension host and the webview
- **Configurable styling** — node colors, grouping, font, background, and visibility per node type

## Usage

```ts
import '@lovs/graph-view';                        // register the web component
import type { GraphData } from '@lovs/graph-view/protocol';  // message types
```

## Development

From the repo root:

```sh
yarn workspace @lovs/graph-view test:unit     # run unit tests
yarn workspace @lovs/graph-view build         # build lib + VS Code bundle
yarn workspace @lovs/graph-view watch         # watch mode (VS Code bundle)
yarn workspace @lovs/graph-view lint          # lint
```
