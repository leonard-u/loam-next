import MarkdownIt from 'markdown-it';
import { markdownItBlockRefs } from './block-refs-markdown-it';

const ID = '6579a1b2-0c3d-4e5f-8a9b-0123456789ab';
const SELF = '00000000-1111-4222-8333-444444444444';

const render = (text: string) =>
  markdownItBlockRefs(new MarkdownIt(), {
    block: id =>
      id === ID
        ? {
            label: 'Wichtig *sehr*',
            markdown: '- Wichtig\n\t- Detail',
            href: '/pages/Ziel.md#L1',
          }
        : id === SELF
        ? { label: 'Ich', markdown: `- {{embed ((${SELF}))}}`, href: '/x.md' }
        : undefined,
    page: name =>
      name === 'Ziel'
        ? { markdown: '- Ganze Seite', href: '/pages/Ziel.md' }
        : undefined,
  }).render(text);

describe('block references in the Markdown preview', () => {
  it('shows a reference as the block’s text, linked to it', () => {
    expect(render(`siehe ((${ID})) hier`)).toEqual(
      '<p>siehe <a class="logseq-block-ref" href="/pages/Ziel.md#L1">Wichtig <em>sehr</em></a> hier</p>\n'
    );
  });

  it('embeds a block with its children, or a page', () => {
    const block = render(`- {{embed ((${ID}))}}`);
    expect(block).toContain('<div class="logseq-embed">');
    expect(block).toContain('<li>Detail</li>');
    expect(render('- {{embed [[Ziel]]}}')).toContain('<li>Ganze Seite</li>');
  });

  it('marks what it cannot find, and stops embedding itself', () => {
    const missing = '11111111-2222-4333-8444-555555555555';
    expect(render(`((${missing}))`)).toContain(
      `<span class="logseq-missing">((${missing}))</span>`
    );
    expect(render('{{embed [[Nirgends]]}}')).toContain(
      '<span class="logseq-missing">{{embed [[Nirgends]]}}</span>'
    );
    expect(render(`{{embed ((${SELF}))}}`)).toContain('logseq-embed-cycle');
  });

  it('leaves code alone', () => {
    expect(render(`\`((${ID}))\``)).toEqual(`<p><code>((${ID}))</code></p>\n`);
  });
});
