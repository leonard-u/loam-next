# Bringing over Foam fixes

Lovs started, as Loam Next, from Foam `vscode@0.51.0` and has moved on, so Foam releases are not merged in. Instead, the [Foam updates workflow](../../.github/workflows/foam-updates.yml) opens an issue each time Foam publishes a newer extension, and its fixes are brought over one by one.

1. Read the changelog linked in the issue and note the fixes that matter for Lovs.
2. Look at the commits behind them:

   ```
   git remote add foam https://github.com/foambubble/foam.git
   git fetch foam --tags
   git log --oneline vscode@0.51.0..vscode@0.52.0 -- packages/foam-core packages/foam-vscode
   git show <commit>
   ```

3. Bring each fix over with a failing test first, like any other bug fix. Where the files still match Foam's, a patch can do the first pass. Rewrite Foam's folders, packages and names in it first (see below), then apply it:

   ```
   git show <commit> > fix.patch
   node scripts/apply-name-map.mjs --patch fix.patch
   git apply fix.patch
   ```

   The rewritten patch shares no history with Lovs' files, so it applies without three-way merging. A patch that does not apply is ported by hand. Either way, review and test it like any fix.

4. Set `FOAM_VERSION` to the release you went through and close the issue.

## Foam's names

Foam's commands, settings, views, context keys and stored state are called `lovs.*` here, its folders `packages/foam-core`, `packages/foam-vscode` and `packages/foam-graph` are `packages/core`, `packages/vscode` and `packages/graph-view`, and its packages `@foam/core` and `@foam/graph-view` are `@lovs/core` and `@lovs/graph-view`. [`scripts/foam-name-map.json`](../../scripts/foam-name-map.json) lists each old name with its new one, and `scripts/apply-name-map.mjs` applies the list:

- `node scripts/apply-name-map.mjs` rewrites the tracked source of `packages/core` and `packages/vscode` (not graph-view, test data, changelogs or docs). This made the renaming commit; running it again changes nothing.
- `node scripts/apply-name-map.mjs --patch <file>` rewrites a patch from Foam, as in step 3.

Most rows match a whole name only, so `foam.files` does not touch `foam.files.exclude`; rows of kind `snippet` match plain text, for names built at runtime. When Lovs gains or loses a name that came from Foam, add or keep its row by hand.
