import { LogseqBlock, blockAt, parseBlocks } from './blocks';
import { OutlineEdit, addBodyLine } from './outliner';

/** A random version 4 UUID, which is what Logseq uses for block IDs */
export function newBlockId(): string {
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    bytes.forEach((_, i) => (bytes[i] = Math.floor(Math.random() * 256)));
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(
    12,
    16
  )}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * The ID of the block the cursor is in, and the edit that adds an `id::`
 * line when it has none yet.
 */
export function ensureBlockId(
  lines: string[],
  cursor: { line: number; character: number },
  id = newBlockId()
): { id: string; edit: OutlineEdit | null } | null {
  const block = blockAt(parseBlocks(lines.join('\n')), cursor.line);
  if (!block || block.isPageProperties) {
    return null;
  }
  if (block.properties.id) {
    return { id: block.properties.id, edit: null };
  }
  return { id, edit: addBodyLine(lines, block, `id:: ${id}`, cursor) };
}

/** A block and its descendants as a Markdown list, without properties */
export function blockTreeMarkdown(
  blocks: LogseqBlock[],
  block: LogseqBlock
): string {
  const depthOf = (b: LogseqBlock) => {
    let depth = 0;
    for (let p = b.parent; p && p !== block.parent; p = p.parent) {
      depth++;
    }
    return depth;
  };
  const out: string[] = [];
  for (const b of blocks) {
    if (b.line < block.line || b.line > block.treeEndLine) {
      continue;
    }
    const indent = '\t'.repeat(depthOf(b));
    const [first, ...rest] = b.content.split('\n');
    const head = [b.marker, b.priority && `[#${b.priority}]`, first]
      .filter(Boolean)
      .join(' ');
    out.push(`${indent}- ${head}`, ...rest.map(l => `${indent}  ${l}`));
  }
  return out.join('\n');
}
