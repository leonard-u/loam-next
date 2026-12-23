# Releasing Lovs

A release is cut from `main` by the [Release workflow](../../.github/workflows/release.yml). It builds and tests the version in `packages/vscode/package.json`, packages the `.vsix` and attaches it to a GitHub release tagged `v<version>`.

## Cutting a release

1. Start from the latest `main` and check it:

   ```
   git switch main
   git pull --ff-only
   yarn reset
   yarn test
   gh workflow run ui-tests.yml --ref main
   ```

   The UI tests drive a real VS Code window. If they fail, look at the failure and its `ui-test-results` screenshots before going ahead.

2. Set the new version in `packages/vscode/package.json`. Lovs is before 1.0: a release with new features raises the minor version, a release with fixes only the patch version.
3. Write the entry in `packages/vscode/CHANGELOG.md` (see below).
4. Update `packages/vscode/WHATS_NEW.md` if users should learn about something or act on it. VS Code shows it once after the update, whenever its content changes; leave it untouched for a release with fixes only.
5. Commit and push:

   ```
   git add packages/vscode
   git commit -m "Release 0.5.1"
   git push
   ```

6. Run the workflow: Actions → Release → Run workflow, or `gh workflow run release.yml --ref main`. Leave **Mark as a pre-release** on for a test build. Turn on **Publish to the VS Code Marketplace and Open VSX** to upload the version to both stores after the GitHub release, as a pre-release if the release is one. The run stops if the version is already released.

## The changelog

The entry lists what changed since the last release, for people who use Lovs. Write it from the history:

```
git log v0.5.0..HEAD --oneline
```

- Leave out documentation, tests, refactoring and tooling that do not change what ships.
- Group commits that make one change into one line.
- Say what changed, not why it was broken or how it was fixed.
- If something no longer works as before, say what to do instead.
- Name a setting or command the way users see it.

For example:

```markdown
## 0.5.1

- Search finds pages by their aliases again
- `lovs.timestamp.format` accepts plain words in single quotes, such as `HH:mm 'Uhr'`
```

`@lovs/core` and `@lovs/graph-view` are private and bundled into the extension, so they have no version or changelog of their own.

## Publishing to the stores

The workflow's `publish` job runs `packages/vscode/release.js`, which cleans, builds, packages and uploads the extension to the VS Code Marketplace and Open VSX. Both uploads use trusted publishing: the stores trust GitHub's OIDC token from `.github/workflows/release.yml` in `leonard-u/lovs`, so no token is stored. It therefore runs only in a workflow job with the `id-token: write` permission. A store that already has the version is skipped, so a rerun after a partial failure completes the other upload.

Setting it up once:

- **VS Code Marketplace:** on the [publisher management page](https://marketplace.visualstudio.com/manage), the publisher → Trusted Publishing: repository `leonard-u/lovs`, workflow `release.yml`. The publisher's ID goes into `publisher` in `packages/vscode/package.json`.
- **Open VSX:** sign the Eclipse Foundation Publisher Agreement, create the namespace, and add `leonard-u/lovs` with workflow `release.yml` as its trusted publisher.

Renaming the repository or the workflow file breaks publishing until both entries are updated.

Until the publisher exists and `publisher` in `packages/vscode/package.json` holds its ID instead of the placeholder `loam-next-dev`, leave **Publish** off.
