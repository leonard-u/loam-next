import { parsePageProperties, parsePropertyLine } from './parser-plugin';
import { pageKey } from './page-name';

export const TASK_MARKERS = [
  'TODO',
  'DOING',
  'NOW',
  'LATER',
  'DONE',
  'WAITING',
  'WAIT',
  'IN-PROGRESS',
  'CANCELED',
  'CANCELLED',
  'STARTED',
];

/** A date from a `SCHEDULED:` or `DEADLINE:` line */
export interface PlanningDate {
  date: Date;
  /** `HH:mm`, when a time is given */
  time?: string;
}

export interface LogseqBlock {
  /** Line of the bullet, or of the first text for a page's opening lines */
  line: number;
  /** Last line of the block itself, its children left out */
  endLine: number;
  /** Last line of the block's last descendant */
  treeEndLine: number;
  /** Column of the bullet, tabs counting as one */
  indent: number;
  parent: LogseqBlock | null;
  hasChildren: boolean;
  /** The text without bullet, marker, priority and properties */
  content: string;
  marker?: string;
  priority?: string;
  properties: Record<string, string>;
  /** Keys of the pages the block itself refers to */
  refs: Set<string>;
  /** IDs of the blocks it refers to or embeds with `((id))` */
  blockRefs: Set<string>;
  collapsed: boolean;
  scheduled?: PlanningDate;
  deadline?: PlanningDate;
  /** The lines a page starts with that set its properties */
  isPageProperties: boolean;
}

const BULLET = /^([\t ]*)-(?:[\t ]+(.*))?$/;
const FENCE = /^\s*(?:-\s+)?(```|~~~)/;
const MARKER = new RegExp(
  `^(?:#{1,6}\\s+)?(${TASK_MARKERS.join('|')})(?=\\s|$)\\s*`
);
/** Bullet, indent and heading marks, then the marker if there is one */
const MARKER_POSITION = new RegExp(
  `^([\\t ]*(?:-[\\t ]+)?(?:#{1,6}[\\t ]+)?)(?:(${TASK_MARKERS.join(
    '|'
  )})(?=\\s|$))?`
);
const PLANNING =
  /(SCHEDULED|DEADLINE):\s*<(\d{4})-(\d{2})-(\d{2})(?:\s+[A-Za-z]+)?(?:\s+(\d{1,2}):(\d{2}))?[^>]*>/g;

/** The dates of a line made of `SCHEDULED:` and `DEADLINE:` only */
function planningOf(
  line: string
): Partial<Record<'scheduled' | 'deadline', PlanningDate>> | null {
  const found: Partial<Record<'scheduled' | 'deadline', PlanningDate>> = {};
  const rest = line.replace(PLANNING, (_m, kind, y, mo, d, h, mi) => {
    found[kind === 'SCHEDULED' ? 'scheduled' : 'deadline'] = {
      date: new Date(Number(y), Number(mo) - 1, Number(d)),
      time: h ? `${h.padStart(2, '0')}:${mi}` : undefined,
    };
    return '';
  });
  return rest.trim() === '' && Object.keys(found).length ? found : null;
}

const PRIORITY = /^\[#([A-C])\]\s*/;
const TAG = /(?:^|[\s,])#([^\s#,[\]"'`]+)/g;

/** A `((id))` reference, or a `{{embed ((id))}}`, in a line */
export interface BlockRefSpan {
  id: string;
  start: number;
  end: number;
  embed: boolean;
}

const BLOCK_REF =
  /\{\{embed\s+\(\(([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)\)\s*\}\}|\(\(([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)\)/gi;

/** The block references in a line, leaving out inline code */
export function blockRefsIn(line: string): BlockRefSpan[] {
  const masked = line.replace(/(`+)(?:[^`]|[^`].*?[^`])\1(?!`)/g, m =>
    ' '.repeat(m.length)
  );
  return [...masked.matchAll(BLOCK_REF)].map(m => ({
    id: (m[1] ?? m[2]).toLowerCase(),
    start: m.index!,
    end: m.index! + m[0].length,
    embed: m[1] !== undefined,
  }));
}

/** Where a line's task marker is, or would go */
export function markerAt(line: string): {
  marker?: string;
  start: number;
  end: number;
} {
  const m = MARKER_POSITION.exec(line)!;
  const start = m[1].length;
  return { marker: m[2], start, end: start + (m[2]?.length ?? 0) };
}

/**
 * The marker that follows on `marker`: none, then each of the workflow's,
 * then none again. One from elsewhere goes on from where it belongs.
 */
export function nextMarker(
  marker: string | undefined,
  workflow: string[]
): string | undefined {
  if (!marker) {
    return workflow[0];
  }
  const step = workflow.includes(marker)
    ? workflow.indexOf(marker)
    : ['TODO', 'LATER'].includes(marker)
    ? 0
    : ['DOING', 'NOW', 'IN-PROGRESS', 'STARTED'].includes(marker)
    ? 1
    : ['DONE', 'CANCELED', 'CANCELLED'].includes(marker)
    ? 2
    : -1;
  return workflow[step + 1];
}

/** Width of an indent, so that tabs and spaces mix the way Logseq reads them */
const widthOf = (indent: string) =>
  Array.from(indent).reduce((w, c) => w + (c === '\t' ? 2 : 1), 0);

export function refsOf(text: string): string[] {
  const plain = text.replace(/`[^`]*`/g, m => ' '.repeat(m.length));
  return [
    ...Array.from(plain.matchAll(/\[\[((?:(?!\[\[|\]\]).)+)\]\]/g)).map(
      m => m[1]
    ),
    ...Array.from(plain.matchAll(TAG)).map(m => m[1].replace(/[.;:!?]+$/, '')),
  ].map(pageKey);
}

export function parseBlocks(text: string): LogseqBlock[] {
  const lines = text.split(/\r?\n/);
  const blocks: LogseqBlock[] = [];
  const stack: Array<{ block: LogseqBlock; width: number }> = [];
  const bodies = new Map<LogseqBlock, string[]>();
  let current: LogseqBlock | null = null;
  let fence: string | null = null;

  const open = (line: number, indent: number, parent: LogseqBlock | null) => {
    const block: LogseqBlock = {
      line,
      endLine: line,
      treeEndLine: line,
      indent,
      parent,
      hasChildren: false,
      content: '',
      properties: {},
      refs: new Set(),
      blockRefs: new Set(),
      collapsed: false,
      isPageProperties: false,
    };
    blocks.push(block);
    bodies.set(block, []);
    return block;
  };

  lines.forEach((raw, i) => {
    const bullet = fence ? null : BULLET.exec(raw);
    if (bullet) {
      const width = widthOf(bullet[1]);
      while (stack.length && stack[stack.length - 1].width >= width) {
        stack.pop();
      }
      const parent = stack[stack.length - 1]?.block ?? null;
      if (parent) {
        parent.hasChildren = true;
      }
      current = open(i, bullet[1].length, parent);
      stack.push({ block: current, width });
      bodies.get(current).push(bullet[2] ?? '');
    } else if (current || raw.trim() !== '') {
      current ??= open(i, 0, null);
      bodies.get(current).push(raw);
    }
    if (current && raw.trim() !== '') {
      for (let b = current; b; b = b.parent) {
        b.treeEndLine = i;
      }
      current.endLine = i;
    }
    const mark = FENCE.exec(raw)?.[1];
    if (mark && (!fence || fence === mark)) {
      fence = fence ? null : mark;
    }
  });

  for (const block of blocks) {
    let inFence = false;
    let inLogbook = false;
    const content: string[] = [];
    const prose: string[] = [];
    for (const line of bodies.get(block)) {
      // Where Logseq records the time spent on a task
      if (!inFence && (inLogbook || line.trim() === ':LOGBOOK:')) {
        inLogbook = line.trim() !== ':END:';
        continue;
      }
      const isFence = FENCE.test(line);
      const planning = inFence || isFence ? null : planningOf(line);
      if (planning) {
        Object.assign(block, planning);
        continue;
      }
      const property =
        inFence || isFence ? null : parsePropertyLine(line, block.line);
      if (property) {
        block.properties[property.key] = property.value;
        // Plain words in `tags::` name pages as well
        if (property.key === 'tags' || property.key === 'alias') {
          property.value
            .split(',')
            .map(v => v.trim().replace(/^#?\[\[|\]\]$|^#/g, ''))
            .filter(Boolean)
            .forEach(v => block.refs.add(pageKey(v)));
        } else {
          refsOf(property.value).forEach(r => block.refs.add(r));
        }
        continue;
      }
      content.push(line.trim());
      if (!inFence && !isFence) {
        prose.push(line);
      }
      if (isFence) {
        inFence = !inFence;
      }
    }
    let first = content.join('\n').trim();
    const marker = MARKER.exec(first);
    if (marker) {
      block.marker = marker[1];
      first = first.slice(marker[0].length);
      block.refs.add(pageKey(marker[1]));
    }
    const priority = PRIORITY.exec(first);
    if (priority) {
      block.priority = priority[1];
      first = first.slice(priority[0].length);
    }
    block.content = first;
    block.collapsed = block.properties['collapsed'] === 'true';
    refsOf(prose.join('\n')).forEach(r => block.refs.add(r));
    prose.forEach(line =>
      blockRefsIn(line).forEach(r => block.blockRefs.add(r.id))
    );
  }

  const pageProperties = parsePageProperties(text);
  if (pageProperties.length && blocks[0]?.content === '') {
    blocks[0].isPageProperties = true;
  }
  return blocks;
}

/** The innermost block `line` is in */
export function blockAt(
  blocks: LogseqBlock[],
  line: number
): LogseqBlock | null {
  let found: LogseqBlock | null = null;
  for (const block of blocks) {
    if (block.line > line) {
      break;
    }
    if (line <= block.treeEndLine) {
      found = block;
    }
  }
  return found;
}
