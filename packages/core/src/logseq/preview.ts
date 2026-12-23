import { blockRefsIn } from './blocks';

/** A part of a line that the live preview shows differently */
export interface PreviewSpan {
  kind:
    | 'hide'
    | 'bullet'
    | 'link'
    | 'tag'
    | 'bold'
    | 'italic'
    | 'strike'
    | 'highlight'
    | 'code'
    | 'heading'
    | 'property'
    | 'blockref';
  start: number;
  end: number;
}

/**
 * How the live preview shows a line of a block: which marks to hide and how
 * to style what they mark. Text inside `code` is left alone.
 */
export function previewSpans(line: string): PreviewSpan[] {
  const spans: PreviewSpan[] = [];
  const add = (kind: PreviewSpan['kind'], start: number, end: number) => {
    if (end > start) {
      spans.push({ kind, start, end });
    }
  };
  // Inline code first; nothing inside it is markup
  let masked = line;
  for (const m of line.matchAll(/(`+)([^`]|[^`].*?[^`])\1(?!`)/g)) {
    const s = m.index!;
    const fence = m[1].length;
    add('hide', s, s + fence);
    add('code', s + fence, s + m[0].length - fence);
    add('hide', s + m[0].length - fence, s + m[0].length);
    masked =
      masked.slice(0, s) +
      ' '.repeat(m[0].length) +
      masked.slice(s + m[0].length);
  }
  const each = (re: RegExp, f: (m: RegExpMatchArray, s: number) => void) => {
    for (const m of masked.matchAll(re)) {
      f(m, m.index!);
    }
  };

  for (const ref of blockRefsIn(masked)) {
    add('blockref', ref.start, ref.end);
    masked =
      masked.slice(0, ref.start) +
      ' '.repeat(ref.end - ref.start) +
      masked.slice(ref.end);
  }

  const bullet = /^([\t ]*)(-)( +)(#{1,6} +)?/.exec(masked);
  if (bullet) {
    const s = bullet[1].length;
    add('bullet', s, s + 1);
    if (bullet[4]) {
      const h = s + 1 + bullet[3].length;
      add('hide', h, h + bullet[4].length);
      add('heading', h + bullet[4].length, line.length);
    }
  }
  const property = /^([\t ]*(?:- +)?)([\p{L}\p{N}_./-]+::)/u.exec(masked);
  if (property) {
    add('property', property[1].length, property[0].length);
  }

  each(/(#?)\[\[((?:(?!\[\[|\]\]).)+)\]\]/g, (m, s) => {
    const open = m[1].length + 2;
    add('hide', s, s + open);
    add(m[1] ? 'tag' : 'link', s + open, s + m[0].length - 2);
    add('hide', s + m[0].length - 2, s + m[0].length);
  });
  each(/(?<!!)\[([^\]]+)\]\(([^)\s]+)\)/g, (m, s) => {
    add('hide', s, s + 1);
    add('link', s + 1, s + 1 + m[1].length);
    add('hide', s + 1 + m[1].length, s + m[0].length);
  });
  each(/(^|[\s,(])(#[^\s#,[\]()"'`]+)/g, (m, s) => {
    const start = s + m[1].length;
    add('tag', start, start + m[2].replace(/[.;:!?]+$/, '').length);
  });
  const paired = (re: RegExp, kind: PreviewSpan['kind'], mark: number) =>
    each(re, (m, s) => {
      const start = s + (m[1]?.length ?? 0);
      const end = start + m[2].length;
      add('hide', start, start + mark);
      add(kind, start + mark, end - mark);
      add('hide', end - mark, end);
    });
  paired(/(^|[^*])(\*\*(?=\S)(?:.*?\S)?\*\*)(?!\*)/g, 'bold', 2);
  paired(/(^|[^*\w])(\*(?=[^\s*])(?:[^*]*?[^\s*])?\*)(?![*\w])/g, 'italic', 1);
  paired(/(^|[^_\w])(_(?=[^\s_])(?:[^_]*?[^\s_])?_)(?![_\w])/g, 'italic', 1);
  paired(/(^|[^~])(~~(?=\S)(?:.*?\S)?~~)/g, 'strike', 2);
  paired(/(^|[^=])(==(?=\S)(?:.*?\S)?==)/g, 'highlight', 2);
  paired(/(^|[^^])(\^\^(?=\S)(?:.*?\S)?\^\^)/g, 'highlight', 2);
  return spans.sort((a, b) => a.start - b.start || a.end - b.end);
}
