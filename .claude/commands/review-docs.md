# Review Docs Command

Review the Lovs documentation for accuracy, completeness and consistency, separately for user docs and developer docs.

## Usage

```
/review-docs [target]
```

- `target` (optional): `user`, `dev`, or omit for both

## How to run it

1. Survey the doc tree.
2. Identify problems.
3. Present the findings and proposed actions.
4. Get confirmation before changing anything.
5. Make the changes.
6. Check that no dangling references remain.

## User docs

`docs/user/getting-started.md`, `features.md` and `settings.md`, plus `packages/vscode/README.md` (the Marketplace page). Audience: people new to Lovs who may not be technical.

Check for:

1. **Stale content**: removed features, renamed commands or settings, instructions that no longer match the UI.
2. **Missing coverage**: commands, keybindings and `lovs.*` settings in `packages/vscode/package.json` that no page mentions.
3. **Contradictions** between the three pages and the README.
4. **Broken links**, including links to screenshots in `packages/vscode/assets/screenshots/`.

Lead with what the user can do, keep one idea per section, and use examples over abstract descriptions.

## Dev docs

`docs/dev/testing-conventions.md`, `foam-updates.md` and `releasing.md`, plus `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md` and `README.md`. Audience: contributors and maintainers.

Check for:

1. **Commands, scripts, paths and workflow names** that no longer exist.
2. **Process drift**: the release and Foam-update steps must match `.github/workflows/` and `scripts/`.
3. **Designs in `docs/designs/`** that are fully built: say so at the top rather than deleting them.

## Dangling references

After a deletion or rename, search the whole repository for the old name:

```bash
git grep -n "old-name"
```

Fix every hit outside `docs/designs/` and the changelogs.

## Output

- Findings grouped as **delete**, **update**, **missing**
- A proposed action for each, presented before anything changes
- A final confirmation that no dangling references remain
