import { FoamGraph } from '../model/graph';
import { Logger } from '../utils/log';
import { createTestNote, createTestWorkspace } from '../../test/test-utils';
import { getOrphans } from './list';

Logger.setLevel('error');

describe('getOrphans', () => {
  it('returns the notes with no links in either direction', () => {
    const workspace = createTestWorkspace()
      .set(createTestNote({ uri: '/linked.md', links: [{ slug: 'target' }] }))
      .set(createTestNote({ uri: '/target.md' }))
      .set(createTestNote({ uri: '/orphan.md' }));
    const graph = FoamGraph.fromWorkspace(workspace);

    expect(getOrphans(workspace, graph).map(r => r.uri.path)).toEqual([
      '/orphan.md',
    ]);
  });

  it('skips attachments and images', () => {
    const workspace = createTestWorkspace()
      .set(createTestNote({ uri: '/orphan.md' }))
      .set(createTestNote({ uri: '/doc.pdf', type: 'attachment' }))
      .set(createTestNote({ uri: '/pic.png', type: 'image' }));
    const graph = FoamGraph.fromWorkspace(workspace);

    expect(getOrphans(workspace, graph).map(r => r.uri.path)).toEqual([
      '/orphan.md',
    ]);
  });

  it('counts a note linking only to an image as an orphan when ignoreOutgoingExcludedTypes is set', () => {
    const workspace = createTestWorkspace()
      .set(createTestNote({ uri: '/note.md', links: [{ slug: 'pic.png' }] }))
      .set(createTestNote({ uri: '/pic.png', type: 'image' }));
    const graph = FoamGraph.fromWorkspace(workspace);

    expect(getOrphans(workspace, graph).map(r => r.uri.path)).toEqual([]);
    expect(
      getOrphans(workspace, graph, { ignoreOutgoingExcludedTypes: true }).map(
        r => r.uri.path
      )
    ).toEqual(['/note.md']);
  });
});
