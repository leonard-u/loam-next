#!/usr/bin/env node
// Applies scripts/foam-name-map.json, the old → new names of Foam and Loam,
// to the repository or to a patch file. See docs/dev/foam-updates.md.
//
//   node scripts/apply-name-map.mjs                 rewrite the tracked source
//   node scripts/apply-name-map.mjs --patch <file>  rewrite a patch file
//
// Running it twice changes nothing the second time.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const map = JSON.parse(
  readFileSync(path.join(root, 'scripts/foam-name-map.json'), 'utf8')
);

const WHOLE_NAME = new Set([
  'command',
  'setting',
  'view',
  'context',
  'state',
  'color',
]);
// A whole name is not part of a longer name: no name character on either side
const NAME_CHAR = 'A-Za-z0-9_.\\-/:';
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const rules = [...map]
  .sort((a, b) => b.old.length - a.old.length)
  .map(({ kind, old, new: replacement }) => {
    if (WHOLE_NAME.has(kind)) {
      const pattern = new RegExp(
        `(?<![${NAME_CHAR}])${escape(old)}(?![${NAME_CHAR}])`,
        'g'
      );
      return text => text.replace(pattern, () => replacement);
    }
    if (kind === 'snippet') {
      return text => text.split(old).join(replacement);
    }
    if (kind === 'folder' || kind === 'package') {
      // A path prefix: `@foam/core/x` and `packages/foam-core/src` match,
      // `@foam/core-x` does not
      const pattern = new RegExp(`${escape(old)}(?![A-Za-z0-9_.\\-])`, 'g');
      return text => text.replace(pattern, () => replacement);
    }
    throw new Error(`Unknown kind "${kind}" for ${old}`);
  });

const rename = text => rules.reduce((result, rule) => rule(result), text);

function rewrite(file) {
  const before = readFileSync(file, 'utf8');
  const after = rename(before);
  if (after !== before) {
    writeFileSync(file, after);
    return true;
  }
  return false;
}

const patchAt = process.argv.indexOf('--patch');
if (patchAt !== -1) {
  const file = process.argv[patchAt + 1];
  if (!file) {
    throw new Error('Usage: apply-name-map.mjs --patch <file>');
  }
  console.log(
    rewrite(file) ? `Renamed in ${file}` : `Nothing to rename in ${file}`
  );
} else {
  const files = execFileSync(
    'git',
    [
      'ls-files',
      'packages/core/src/',
      'packages/core/test/',
      'packages/vscode/src/',
      'packages/vscode/package.json',
    ],
    { cwd: root, encoding: 'utf8' }
  )
    .split('\n')
    .filter(Boolean);
  const changed = files.filter(file => rewrite(path.join(root, file)));
  console.log(`Renamed in ${changed.length} of ${files.length} files`);
}
