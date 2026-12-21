import { ALWAYS_EXCLUDED, filesExcludeGlobs } from './config';
import { URI } from './model/uri';
import { GlobMatcher } from './services/glob-matcher';

describe('ALWAYS_EXCLUDED', () => {
  it('excludes what is never workspace content', () => {
    const root = URI.file('/workspace');
    const matcher = new GlobMatcher([
      { uri: root, include: ['**/*'], exclude: ALWAYS_EXCLUDED },
    ]);

    for (const path of [
      '.foam/trash/note.md',
      '.git/note.md',
      '.hg/note.md',
      '.svn/note.md',
      'notes/.DS_Store',
      'notes/Thumbs.db',
    ]) {
      expect(matcher.isMatch(root.joinPath(...path.split('/')))).toBe(false);
    }
    expect(matcher.isMatch(root.joinPath('notes', 'note.md'))).toBe(true);
  });
});

describe('filesExcludeGlobs', () => {
  it('uses the files.exclude keys set to true, not those set to false', () => {
    // `false` switches a pattern off, typically one of VS Code's own defaults
    expect(
      filesExcludeGlobs({ '**/drafts/**': true, '**/archive/**': false })
    ).toEqual(['**/drafts/**']);
  });

  it('leaves out files.exclude exceptions', () => {
    // Since VS Code 1.145 a `!` key re-includes part of an excluded folder.
    // Passed on as a glob, `!archive/2024` would match every path but that one.
    expect(
      filesExcludeGlobs({ '**/archive/**': true, '!archive/2024': true })
    ).toEqual(['**/archive/**']);
  });

  it('leaves out patterns that files.exclude applies only next to a sibling', () => {
    // A glob can't check for the sibling, and excluding every match would drop
    // all notes here, not just the ones VS Code hides
    expect(
      filesExcludeGlobs({ '**/*.md': { when: '$(basename).ipynb' } })
    ).toEqual([]);
  });
});
