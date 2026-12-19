# Bringing over Foam fixes

Loam Next started from Foam `vscode@0.51.0` and has moved on, so Foam releases are not merged in. Instead, the [Foam updates workflow](../../.github/workflows/foam-updates.yml) opens an issue each time Foam publishes a newer extension, and its fixes are brought over one by one.

1. Read the changelog linked in the issue and note the fixes that matter for Loam Next.
2. Look at the commits behind them:

   ```
   git remote add foam https://github.com/foambubble/foam.git
   git fetch foam --tags
   git log --oneline vscode@0.51.0..vscode@0.52.0 -- packages/foam-core packages/foam-vscode
   git show <commit>
   ```

3. Bring each fix over with a failing test first, like any other bug fix. Where the files still match Foam's, `git show <commit> | git apply --3way` can do the first pass.
4. Set `FOAM_VERSION` to the release you went through and close the issue.
