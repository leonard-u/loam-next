import MarkdownIt from 'markdown-it';

export interface BlockRefLookup {
  block(
    id: string
  ): { label: string; markdown: string; href: string } | undefined;
  page(name: string): { markdown: string; href: string } | undefined;
}

const UUID =
  '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
// Page embeds are taken out of the source before wikilinks are parsed
const PAGE_MARK = '\uE000';
const PAGE_EMBED = /\{\{embed\s+\[\[((?:(?!\]\]).)+)\]\]\s*\}\}/g;
const IN_TEXT = new RegExp(
  `\\{\\{embed\\s+\\(\\((${UUID})\\)\\)\\s*\\}\\}|\\(\\((${UUID})\\)\\)|${PAGE_MARK}([^${PAGE_MARK}]*)${PAGE_MARK}`,
  'g'
);
const MAX_DEPTH = 3;

/**
 * Renders `((id))` as the block's text, and `{{embed ((id))}}` and
 * `{{embed [[page]]}}` as the block with its children or the whole page.
 */
export function markdownItBlockRefs(
  md: MarkdownIt,
  lookup: BlockRefLookup
): MarkdownIt {
  const escape = md.utils.escapeHtml;
  let depth = 0;

  md.core.ruler.after('normalize', 'logseq_page_embeds', state => {
    state.src = state.src.replace(
      PAGE_EMBED,
      (_m, name) => `${PAGE_MARK}${encodeURIComponent(name)}${PAGE_MARK}`
    );
  });

  md.core.ruler.push('logseq_block_refs', state => {
    for (const block of state.tokens) {
      if (block.type !== 'inline' || !block.children) {
        continue;
      }
      block.children = block.children.flatMap(token => {
        if (token.type !== 'text' || token.content.search(IN_TEXT) < 0) {
          return [token];
        }
        const out: typeof block.children = [];
        let last = 0;
        const text = (content: string) => {
          if (content) {
            const t = new state.Token('text', '', 0);
            t.content = content;
            out.push(t);
          }
        };
        for (const m of token.content.matchAll(IN_TEXT)) {
          text(token.content.slice(last, m.index));
          const t = new state.Token(
            m[2] ? 'logseq_block_ref' : 'logseq_embed',
            '',
            0
          );
          t.meta =
            m[3] !== undefined
              ? { page: decodeURIComponent(m[3]) }
              : { id: (m[1] ?? m[2]).toLowerCase() };
          out.push(t);
          last = m.index! + m[0].length;
        }
        text(token.content.slice(last));
        return out;
      });
    }
  });

  const missing = (text: string) =>
    `<span class="logseq-missing">${escape(text)}</span>`;
  const nested = (render: () => string, fallback: string) => {
    if (depth >= MAX_DEPTH) {
      return `<span class="logseq-embed-cycle">${escape(fallback)}</span>`;
    }
    depth++;
    try {
      return render();
    } finally {
      depth--;
    }
  };

  md.renderer.rules.logseq_block_ref = (tokens, i) => {
    const { id } = tokens[i].meta;
    const found = lookup.block(id);
    if (!found) {
      return missing(`((${id}))`);
    }
    return `<a class="logseq-block-ref" href="${escape(found.href)}">${nested(
      () => md.renderInline(found.label),
      found.label
    )}</a>`;
  };

  md.renderer.rules.logseq_embed = (tokens, i) => {
    const { id, page } = tokens[i].meta;
    const found = id ? lookup.block(id) : lookup.page(page);
    if (!found) {
      return missing(id ? `{{embed ((${id}))}}` : `{{embed [[${page}]]}}`);
    }
    return `<div class="logseq-embed">${nested(
      () => md.render(found.markdown),
      id ? `((${id}))` : page
    )}</div>`;
  };
  return md;
}
