import {
  findFirstTemplate,
  getDailyNoteTemplateCandidateUris,
  getNewNoteTemplateCandidateUris,
  getTemplatesDir,
} from './template-discovery';
import { URI } from '../model/uri';

describe('getTemplatesDir', () => {
  it('defaults to .foam/templates under the workspace root', () => {
    const root = URI.file('/workspace');
    const templates = getTemplatesDir(root);
    expect(templates.path).toBe('/workspace/.foam/templates');
  });
});

describe('getDailyNoteTemplateCandidateUris', () => {
  it('returns daily-note.js and daily-note.md under the templates dir', () => {
    const dir = URI.file('/workspace/.foam/templates');
    const candidates = getDailyNoteTemplateCandidateUris(dir);
    expect(candidates.map(c => c.path)).toEqual([
      '/workspace/.foam/templates/daily-note.js',
      '/workspace/.foam/templates/daily-note.md',
    ]);
  });
});

describe('getNewNoteTemplateCandidateUris', () => {
  it('returns new-note.js and new-note.md under the templates dir', () => {
    const dir = URI.file('/workspace/.foam/templates');
    const candidates = getNewNoteTemplateCandidateUris(dir);
    expect(candidates.map(c => c.path)).toEqual([
      '/workspace/.foam/templates/new-note.js',
      '/workspace/.foam/templates/new-note.md',
    ]);
  });
});

describe('findFirstTemplate', () => {
  const projectDir = URI.file('/project/.foam/templates');
  const notesDir = URI.file('/notes/.foam/templates');
  const existing =
    (...paths: string[]) =>
    async (uri: URI) =>
      paths.includes(uri.path);

  it('uses the template of a later root when the first root has none (#1711)', async () => {
    const found = await findFirstTemplate(
      [projectDir, notesDir],
      getNewNoteTemplateCandidateUris,
      existing('/notes/.foam/templates/new-note.md')
    );
    expect(found?.path).toBe('/notes/.foam/templates/new-note.md');
  });

  it("prefers an earlier root's template over any template of a later root", async () => {
    const found = await findFirstTemplate(
      [projectDir, notesDir],
      getNewNoteTemplateCandidateUris,
      existing(
        '/project/.foam/templates/new-note.md',
        '/notes/.foam/templates/new-note.js'
      )
    );
    expect(found?.path).toBe('/project/.foam/templates/new-note.md');
  });

  it('follows the candidate order within a root', async () => {
    const found = await findFirstTemplate(
      [projectDir],
      getDailyNoteTemplateCandidateUris,
      existing(
        '/project/.foam/templates/daily-note.md',
        '/project/.foam/templates/daily-note.js'
      )
    );
    expect(found?.path).toBe('/project/.foam/templates/daily-note.js');
  });

  it('returns undefined when no root has the template', async () => {
    const found = await findFirstTemplate(
      [projectDir, notesDir],
      getNewNoteTemplateCandidateUris,
      existing('/notes/.foam/templates/daily-note.md')
    );
    expect(found).toBeUndefined();
  });
});
