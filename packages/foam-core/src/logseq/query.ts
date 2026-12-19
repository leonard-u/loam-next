import { LogseqBlock } from './blocks';
import { pageKey } from './page-name';

/** A page with its blocks, the unit queries and the search run over */
export interface LogseqPage {
  name: string;
  /** Keys of every name the page goes by */
  keys: Set<string>;
  journalDate: Date | null;
  properties: Record<string, string>;
  blocks: LogseqBlock[];
}

export interface QueryContext {
  today: Date;
  /** Key of a page's own name, for a key that may be an alias of it */
  canonical: (key: string) => string;
  parseJournalTitle: (title: string) => Date | null;
}

export class UnsupportedQueryError extends Error {}

type Node =
  | { kind: 'list'; items: Node[] }
  | { kind: 'page'; value: string }
  | { kind: 'text'; value: string }
  | { kind: 'word'; value: string };

/** `{{query …}}` on a line, the whole macro and what it asks for */
export function findQueries(
  line: string
): Array<{ start: number; end: number; query: string }> {
  const found: Array<{ start: number; end: number; query: string }> = [];
  for (const m of line.matchAll(/\{\{query\s+(.*?)\}\}/gi)) {
    found.push({
      start: m.index!,
      end: m.index! + m[0].length,
      query: m[1].trim(),
    });
  }
  return found;
}

function read(text: string): Node[] {
  const tokens =
    /\s+|\(|\)|#?\[\[((?:(?!\]\]).)+)\]\]|"((?:\\.|[^"\\])*)"|#([^\s()]+)|[^\s()"]+/g;
  const root: Node[] = [];
  const stack: Node[][] = [root];
  for (const m of text.matchAll(tokens)) {
    const top = stack[stack.length - 1];
    if (/^\s/.test(m[0])) {
      continue;
    } else if (m[0] === '(') {
      const items: Node[] = [];
      top.push({ kind: 'list', items });
      stack.push(items);
    } else if (m[0] === ')') {
      if (stack.length === 1) {
        throw new UnsupportedQueryError('Unexpected closing parenthesis');
      }
      stack.pop();
    } else if (m[1] !== undefined || m[3] !== undefined) {
      top.push({ kind: 'page', value: m[1] ?? m[3] });
    } else if (m[2] !== undefined) {
      top.push({ kind: 'text', value: m[2].replace(/\\(.)/g, '$1') });
    } else {
      top.push({ kind: 'word', value: m[0] });
    }
  }
  if (stack.length > 1) {
    throw new UnsupportedQueryError('Missing closing parenthesis');
  }
  return root;
}

type Test = (block: LogseqBlock | null, page: LogseqPage) => boolean;
interface Compiled {
  test: Test;
  /** Whether it only asks about pages, so that pages are the result */
  pageOnly: boolean;
}

const valueOf = (node: Node | undefined, operator: string): string => {
  if (!node || node.kind === 'list') {
    throw new UnsupportedQueryError(`(${operator} …) is missing a value`);
  }
  return node.value;
};

/** Whether a property's value is, or lists, `expected` */
export function propertyHas(value: string | undefined, expected?: string): boolean {
  if (value === undefined) {
    return false;
  }
  if (expected === undefined) {
    return true;
  }
  const clean = (v: string) =>
    pageKey(v.trim().replace(/^#?\[\[|\]\]$|^#|^"|"$/g, ''));
  return (
    clean(value) === clean(expected) ||
    value.split(',').some(v => clean(v) === clean(expected))
  );
}

export function dateOf(value: string, ctx: QueryContext): Date {
  const { today } = ctx;
  const at = (days: number) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  const word = value.toLowerCase();
  const named = { today: 0, now: 0, yesterday: -1, tomorrow: 1 }[word];
  if (named !== undefined) {
    return at(named);
  }
  const relative = /^([+-]?\d+)([dwmy])$/.exec(word);
  if (relative) {
    const n = Number(relative[1]);
    const unit = relative[2];
    if (unit === 'd' || unit === 'w') {
      return at(n * (unit === 'w' ? 7 : 1));
    }
    return new Date(
      today.getFullYear() + (unit === 'y' ? n : 0),
      today.getMonth() + (unit === 'm' ? n : 0),
      today.getDate()
    );
  }
  const date = ctx.parseJournalTitle(value);
  if (!date) {
    throw new UnsupportedQueryError(`"${value}" is not a date`);
  }
  return date;
}

function compile(node: Node, ctx: QueryContext): Compiled {
  if (node.kind === 'page') {
    const key = ctx.canonical(pageKey(node.value));
    return {
      pageOnly: false,
      test: block => {
        // A block also stands under what its ancestors refer to
        for (let b = block; b; b = b.parent) {
          for (const ref of b.refs) {
            if (ctx.canonical(ref) === key) {
              return true;
            }
          }
        }
        return false;
      },
    };
  }
  if (node.kind === 'text') {
    const text = node.value.toLowerCase();
    return {
      pageOnly: false,
      test: block => !!block && block.content.toLowerCase().includes(text),
    };
  }
  if (node.kind === 'word') {
    throw new UnsupportedQueryError(`"${node.value}" is not supported`);
  }
  const [head, ...args] = node.items;
  if (!head) {
    throw new UnsupportedQueryError('Empty parentheses');
  }
  if (head.kind !== 'word') {
    return all(node.items, ctx);
  }
  const operator = head.value.toLowerCase();
  const plain = (n: Node) => valueOf(n, operator);
  switch (operator) {
    case 'and':
      return all(args, ctx);
    case 'or': {
      const parts = args.map(a => compile(a, ctx));
      return {
        pageOnly: parts.every(p => p.pageOnly),
        test: (b, p) => parts.some(part => part.test(b, p)),
      };
    }
    case 'not': {
      const inner = all(args, ctx);
      return { pageOnly: inner.pageOnly, test: (b, p) => !inner.test(b, p) };
    }
    case 'task':
    case 'todo': {
      const markers = args.map(a => plain(a).toUpperCase());
      return {
        pageOnly: false,
        test: b =>
          !!b?.marker && (!markers.length || markers.includes(b.marker)),
      };
    }
    case 'priority': {
      const wanted = args.map(a => plain(a).toUpperCase());
      return {
        pageOnly: false,
        test: b =>
          !!b?.priority && (!wanted.length || wanted.includes(b.priority)),
      };
    }
    case 'property':
    case 'page-property': {
      const key = plain(args[0]).replace(/^:/, '').toLowerCase();
      const value = args[1] && plain(args[1]);
      return operator === 'property'
        ? {
            pageOnly: false,
            test: b => !!b && propertyHas(b.properties[key], value),
          }
        : {
            pageOnly: true,
            test: (_b, p) => propertyHas(p.properties[key], value),
          };
    }
    case 'page-tags':
    case 'tags': {
      const wanted = args.map(plain);
      return {
        pageOnly: true,
        test: (_b, p) => wanted.some(v => propertyHas(p.properties['tags'], v)),
      };
    }
    case 'page': {
      const key = pageKey(plain(args[0]));
      return { pageOnly: false, test: (_b, p) => p.keys.has(key) };
    }
    case 'namespace': {
      const prefix = pageKey(plain(args[0])) + '/';
      return {
        pageOnly: true,
        test: (_b, p) => pageKey(p.name).startsWith(prefix),
      };
    }
    case 'between': {
      if (args.length !== 2) {
        throw new UnsupportedQueryError('(between …) needs two dates');
      }
      const ends = args.map(a => dateOf(plain(a), ctx).getTime());
      const from = Math.min(...ends);
      const to = Math.max(...ends);
      return {
        pageOnly: false,
        test: (_b, p) => {
          const time = p.journalDate?.getTime();
          return time !== undefined && time >= from && time <= to;
        },
      };
    }
    default:
      throw new UnsupportedQueryError(`(${operator} …) is not supported`);
  }
}

function all(nodes: Node[], ctx: QueryContext): Compiled {
  // Sorting does not change which blocks are found
  const parts = nodes
    .filter(
      n =>
        !(
          n.kind === 'list' &&
          n.items[0]?.kind === 'word' &&
          n.items[0].value.toLowerCase() === 'sort-by'
        )
    )
    .map(n => compile(n, ctx));
  if (!parts.length) {
    throw new UnsupportedQueryError('The query is empty');
  }
  return {
    pageOnly: parts.every(p => p.pageOnly),
    test: (b, p) => parts.every(part => part.test(b, p)),
  };
}

export interface QueryResult<P extends LogseqPage> {
  page: P;
  /** `null` when the result is the page itself */
  block: LogseqBlock | null;
}

/**
 * Runs a simple query (`{{query …}}`). Advanced, Datalog queries are not
 * covered; they and unknown filters throw {@link UnsupportedQueryError}.
 */
export function runQuery<P extends LogseqPage>(
  query: string,
  pages: Iterable<P>,
  ctx: QueryContext
): Array<QueryResult<P>> {
  const nodes = read(query);
  // A query of nothing but words is a full-text search
  const compiled =
    nodes.length && nodes.every(n => n.kind === 'word')
      ? compile(
          { kind: 'text', value: nodes.map(n => (n as any).value).join(' ') },
          ctx
        )
      : all(nodes, ctx);
  const results: Array<QueryResult<P>> = [];
  for (const page of pages) {
    if (compiled.pageOnly) {
      if (compiled.test(null, page)) {
        results.push({ page, block: null });
      }
      continue;
    }
    const matched = new Set<LogseqBlock>();
    for (const block of page.blocks) {
      if (
        block.isPageProperties ||
        findQueries(block.content).length ||
        !compiled.test(block, page)
      ) {
        continue;
      }
      let ancestor = block.parent;
      while (ancestor && !matched.has(ancestor)) {
        ancestor = ancestor.parent;
      }
      matched.add(block);
      // Shown as part of the ancestor that matched already
      if (!ancestor && (block.content || block.marker)) {
        results.push({ page, block });
      }
    }
  }
  return results.sort(byJournalThenName);
}

/** Latest journals first, then the other pages by name */
export function byJournalThenName(
  a: QueryResult<LogseqPage>,
  b: QueryResult<LogseqPage>
): number {
  const [x, y] = [a.page.journalDate, b.page.journalDate];
  if (x && y && x.getTime() !== y.getTime()) {
    return y.getTime() - x.getTime();
  }
  if (!x !== !y) {
    return x ? -1 : 1;
  }
  return (
    a.page.name.localeCompare(b.page.name) ||
    (a.block?.line ?? 0) - (b.block?.line ?? 0)
  );
}
