import { blockRefsIn, parseBlocks } from './blocks';
import { blockTreeMarkdown, ensureBlockId, newBlockId } from './block-refs';
import { previewSpans } from './preview';

const ID = '6579a1b2-0c3d-4e5f-8a9b-0123456789ab';
const OTHER = '00000000-1111-4222-8333-444444444444';

describe('block references', () => {
  it('finds references and embeds in a line', () => {
    expect(blockRefsIn(`- see ((${ID})) and {{embed ((${OTHER}))}}`)).toEqual([
      { id: ID, start: 6, end: 46, embed: false },
      { id: OTHER, start: 51, end: 101, embed: true },
    ]);
    expect(blockRefsIn('- ((not an id)) `((' + ID + '))`')).toEqual([]);
  });

  it('records the blocks a block refers to', () => {
    const [block] = parseBlocks(`- TODO see ((${ID}))\n  id:: ${OTHER}`);
    expect([...block.blockRefs]).toEqual([ID]);
    expect(block.properties.id).toEqual(OTHER);
  });

  it('makes IDs the way Logseq writes them', () => {
    expect(newBlockId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    );
    expect(newBlockId()).not.toEqual(newBlockId());
  });

  it('gives a block an ID below its first line, or keeps the one it has', () => {
    const lines = ['- Eins', '\t- Zwei', '\t  more', '- Drei'];
    expect(ensureBlockId(lines, { line: 2, character: 4 }, ID)).toEqual({
      id: ID,
      edit: {
        start: 1,
        end: 1,
        lines: ['\t- Zwei', `\t  id:: ${ID}`],
        cursor: { line: 3, character: 4 },
      },
    });
    expect(
      ensureBlockId(['- Eins', `  id:: ${OTHER}`], { line: 0, character: 0 })
    ).toEqual({ id: OTHER, edit: null });
    expect(
      ensureBlockId(['tags:: x', '', '- A'], { line: 0, character: 0 })
    ).toBeNull();
  });

  it('writes a block with its children as Markdown', () => {
    const blocks = parseBlocks(
      [
        '- Eltern',
        `\t- TODO Kind ((${ID}))`,
        `\t  id:: ${OTHER}`,
        '\t  zweite Zeile',
        '\t\t- Enkel',
        '- Nachbar',
      ].join('\n')
    );
    expect(blockTreeMarkdown(blocks, blocks[1])).toEqual(
      `- TODO Kind ((${ID}))\n  zweite Zeile\n\t- Enkel`
    );
    expect(blockTreeMarkdown(blocks, blocks[0])).toEqual(
      `- Eltern\n\t- TODO Kind ((${ID}))\n\t  zweite Zeile\n\t\t- Enkel`
    );
  });

  it('marks references for the live preview', () => {
    expect(previewSpans(`- a ((${ID}))`)).toContainEqual({
      kind: 'blockref',
      start: 4,
      end: 44,
    });
  });
});
