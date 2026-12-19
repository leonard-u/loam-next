import { LogseqBlock, blockAt, parseBlocks } from './blocks';

/** Replaces lines `start` to `end` with `lines` and puts the cursor at `cursor` */
export interface OutlineEdit {
  start: number;
  end: number;
  lines: string[];
  cursor: { line: number; character: number };
  /** Where the selection starts, when more than the cursor stays selected */
  anchor?: { line: number; character: number };
}

const BULLET_LINE = /^([\t ]*)-(?:[\t ]+|$)/;

/**
 * Puts `text` on a line of its own below the block's first line, indented
 * like the block's body, the way Logseq writes properties and dates.
 */
export function addBodyLine(
  lines: string[],
  block: LogseqBlock,
  text: string,
  cursor: { line: number; character: number }
): OutlineEdit {
  const bullet = /^([\t ]*)-[\t ]/.exec(lines[block.line]);
  const indent = bullet
    ? `${bullet[1]}  `
    : /^[\t ]*/.exec(lines[block.line])[0];
  return {
    start: block.line,
    end: block.line,
    lines: [lines[block.line], indent + text],
    cursor:
      cursor.line > block.line
        ? { line: cursor.line + 1, character: cursor.character }
        : cursor,
  };
}

/** The indent one level adds: a tab, unless the page indents with spaces */
export function indentUnit(lines: string[]): string {
  for (const line of lines) {
    const m = /^([\t ]+)-(?:\s|$)/.exec(line);
    if (m) {
      return m[1].startsWith('\t') ? '\t' : m[1].length >= 4 ? '    ' : '  ';
    }
  }
  return '\t';
}

/** Whether `line` is inside a fenced code block */
export function inCodeFence(lines: string[], line: number): boolean {
  let fence: string | null = null;
  for (let i = 0; i < line; i++) {
    const mark = /^\s*(?:-\s+)?(```|~~~)/.exec(lines[i])?.[1];
    if (mark && (!fence || fence === mark)) {
      fence = fence ? null : mark;
    }
  }
  return fence !== null;
}

const siblingsOf = (blocks: LogseqBlock[], block: LogseqBlock) =>
  blocks.filter(b => b.parent === block.parent && !b.isPageProperties);

/** The blocks the selected lines are in, without those inside another of them */
export function selectedBlocks(
  blocks: LogseqBlock[],
  fromLine: number,
  toLine: number
): LogseqBlock[] {
  const found: LogseqBlock[] = [];
  for (let line = fromLine; line <= toLine; line++) {
    const block = blockAt(blocks, line);
    if (block && !block.isPageProperties && !found.includes(block)) {
      found.push(block);
    }
  }
  return found.filter(b => {
    for (let p = b.parent; p; p = p.parent) {
      if (found.includes(p)) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Indents (1) or outdents (-1) the selected blocks with their children. A
 * block is only indented below a sibling before it, and only outdented when
 * it has a parent; otherwise nothing changes, as in Logseq.
 */
export function shiftBlocks(
  lines: string[],
  fromLine: number,
  toLine: number,
  direction: 1 | -1,
  cursor: { line: number; character: number },
  anchor?: { line: number; character: number }
): OutlineEdit | null {
  const blocks = parseBlocks(lines.join('\n'));
  const chosen = selectedBlocks(blocks, fromLine, toLine);
  if (!chosen.length) {
    return null;
  }
  const ok = chosen.every(b =>
    direction === 1
      ? siblingsOf(blocks, b).indexOf(b) > 0
      : b.parent !== null && !b.parent.isPageProperties
  );
  if (!ok) {
    return null;
  }
  const unit = indentUnit(lines);
  const start = chosen[0].line;
  const end = chosen[chosen.length - 1].treeEndLine;
  const changed = new Map<number, number>();
  const out = lines.slice(start, end + 1).map((text, i) => {
    const line = start + i;
    if (!chosen.some(b => line >= b.line && line <= b.treeEndLine)) {
      return text;
    }
    if (direction === 1) {
      changed.set(line, unit.length);
      return text.trim() ? unit + text : text;
    }
    const strip = text.startsWith(unit)
      ? unit.length
      : text.startsWith('\t')
      ? 1
      : Math.min(2, /^ */.exec(text)[0].length);
    changed.set(line, -strip);
    return text.slice(strip);
  });
  const move = (p: { line: number; character: number }) => ({
    line: p.line,
    character: Math.max(0, p.character + (changed.get(p.line) ?? 0)),
  });
  return {
    start,
    end,
    lines: out,
    cursor: move(cursor),
    anchor: anchor && move(anchor),
  };
}

/** Moves the block at `line`, with its children, above or below its sibling */
export function moveBlock(
  lines: string[],
  fromLine: number,
  toLine: number,
  direction: 1 | -1,
  cursor: { line: number; character: number }
): OutlineEdit | null {
  const blocks = parseBlocks(lines.join('\n'));
  const chosen = selectedBlocks(blocks, fromLine, toLine);
  if (!chosen.length) {
    return null;
  }
  const siblings = siblingsOf(blocks, chosen[0]);
  const first = siblings.indexOf(chosen[0]);
  const last = siblings.indexOf(chosen[chosen.length - 1]);
  // Only a run of siblings moves together
  if (first < 0 || last - first + 1 !== chosen.length) {
    return null;
  }
  const other = siblings[direction === 1 ? last + 1 : first - 1];
  if (!other) {
    return null;
  }
  const own = [chosen[0].line, chosen[chosen.length - 1].treeEndLine];
  if (direction === -1) {
    const above = lines.slice(other.line, own[0]);
    const moving = lines.slice(own[0], own[1] + 1);
    return {
      start: other.line,
      end: own[1],
      lines: [...moving, ...above],
      cursor: {
        line: cursor.line - above.length,
        character: cursor.character,
      },
    };
  }
  const moving = lines.slice(own[0], other.line);
  const below = lines.slice(other.line, other.treeEndLine + 1);
  return {
    start: own[0],
    end: other.treeEndLine,
    lines: [...below, ...moving],
    cursor: { line: cursor.line + below.length, character: cursor.character },
  };
}

/**
 * What Enter does: a new block after this one, holding what stands after the
 * cursor; a new block above, at the start of a block; or, in an empty block
 * inside another, outdenting it. `null` leaves Enter to the editor.
 */
export function enterInBlock(
  lines: string[],
  cursor: { line: number; character: number }
): OutlineEdit | null {
  const { line, character } = cursor;
  const text = lines[line];
  if (inCodeFence(lines, line + 1) || /^\s*(?:-\s+)?\|/.test(text)) {
    return null;
  }
  const blocks = parseBlocks(lines.join('\n'));
  const block = blockAt(blocks, line);
  const bullet = BULLET_LINE.exec(lines[block?.line ?? line] ?? '');
  if (!block || block.isPageProperties || !bullet) {
    return null;
  }
  // Within a property, as `key:: value`, Enter is a plain line break
  if (line !== block.line && /^\s*[\p{L}\p{N}_./-]+::/u.test(text)) {
    return null;
  }
  const indent = bullet[1];
  const contentStart = bullet[0].length;
  const empty =
    text.slice(contentStart).trim() === '' &&
    block.endLine === block.line &&
    !block.hasChildren;
  if (empty && line === block.line) {
    if (block.parent && !block.parent.isPageProperties) {
      return shiftBlocks(lines, line, line, -1, cursor);
    }
  }
  if (
    line === block.line &&
    character <= contentStart &&
    text.slice(contentStart).trim() !== ''
  ) {
    return {
      start: line,
      end: line,
      lines: [`${indent}- `, text],
      cursor: { line: line + 1, character },
    };
  }
  const head = text.slice(0, character).trimEnd();
  const tail = text.slice(character).trim();
  const childIndent =
    block.hasChildren && !block.collapsed
      ? /^[\t ]*/.exec(lines[blocks.find(b => b.parent === block).line])[0]
      : indent;
  const at =
    block.hasChildren && !block.collapsed ? block.endLine : block.treeEndLine;
  const newLine = `${childIndent}- ${tail}`;
  const start = line;
  const before = lines.slice(line + 1, at + 1);
  return {
    start,
    end: at,
    lines: [head === indent + '-' ? `${indent}- ` : head, ...before, newLine],
    cursor: { line: at + 1, character: childIndent.length + 2 },
  };
}

/** A line break within the block, lined up with its text */
export function softBreak(
  lines: string[],
  cursor: { line: number; character: number }
): OutlineEdit | null {
  const blocks = parseBlocks(lines.join('\n'));
  const block = blockAt(blocks, cursor.line);
  const bullet = block && BULLET_LINE.exec(lines[block.line]);
  if (!bullet) {
    return null;
  }
  const text = lines[cursor.line];
  const indent = bullet[1] + '  ';
  return {
    start: cursor.line,
    end: cursor.line,
    lines: [
      text.slice(0, cursor.character).trimEnd(),
      indent + text.slice(cursor.character).trimStart(),
    ],
    cursor: { line: cursor.line + 1, character: indent.length },
  };
}

/** Backspace in an empty block without children removes the block */
export function backspaceInBlock(
  lines: string[],
  cursor: { line: number; character: number }
): OutlineEdit | null {
  const text = lines[cursor.line];
  const bullet = BULLET_LINE.exec(text);
  if (
    !bullet ||
    cursor.line === 0 ||
    text.slice(bullet[0].length).trim() !== '' ||
    cursor.character !== text.length
  ) {
    return null;
  }
  const blocks = parseBlocks(lines.join('\n'));
  const block = blockAt(blocks, cursor.line);
  if (!block || block.hasChildren || block.endLine !== block.line) {
    return null;
  }
  const previous = lines[cursor.line - 1];
  return {
    start: cursor.line - 1,
    end: cursor.line,
    lines: [previous],
    cursor: { line: cursor.line - 1, character: previous.length },
  };
}
