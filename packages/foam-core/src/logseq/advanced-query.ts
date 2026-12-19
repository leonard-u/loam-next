import { LogseqBlock } from './blocks';
import { pageKey } from './page-name';
import {
  LogseqPage,
  QueryContext,
  QueryResult,
  UnsupportedQueryError,
  byJournalThenName,
  dateOf,
  propertyHas,
  runQuery,
} from './query';

/** A `#+BEGIN_QUERY` … `#+END_QUERY` block: its lines and what is inside */
export function findAdvancedQueries(
  lines: string[]
): Array<{ start: number; end: number; text: string }> {
  const found: Array<{ start: number; end: number; text: string }> = [];
  for (let i = 0; i < lines.length; i++) {
    const begin = /^([\t ]*(?:-[\t ]+)?)#\+BEGIN_QUERY\s*$/i.exec(lines[i]);
    if (!begin) {
      continue;
    }
    const end = lines.findIndex(
      (l, j) => j > i && /^[\t ]*(?:-[\t ]+)?#\+END_QUERY\s*$/i.test(l)
    );
    if (end < 0) {
      break;
    }
    const width = begin[1].length;
    const text = lines
      .slice(i + 1, end)
      .map(l => l.replace(new RegExp(`^[\\t ]{0,${width}}`), ''))
      .join('\n');
    found.push({ start: i, end, text });
    i = end;
  }
  return found;
}

// ---- EDN, as far as queries use it ----

interface Coll<T extends string> {
  t: T;
  items: Edn[];
  start: number;
  end: number;
}
interface Atom<T extends string, V> {
  t: T;
  v: V;
  start: number;
  end: number;
}
type Sym = Atom<'sym', string>;
type Edn =
  | Coll<'list'>
  | Coll<'vector'>
  | Coll<'map'>
  | Coll<'set'>
  | Atom<'str', string>
  | Atom<'num', number>
  | Atom<'kw', string>
  | Sym;

function readEdn(src: string): Edn {
  const tokens =
    /[\s,]+|;[^\n]*|#\{|[()[\]{}]|"((?:\\.|[^"\\])*)"|[^\s,()[\]{}";]+/g;
  const closers: Record<string, string> = {
    '(': ')',
    '[': ']',
    '{': '}',
    '#{': '}',
  };
  const kinds: Record<string, 'list' | 'vector' | 'map' | 'set'> = {
    '(': 'list',
    '[': 'vector',
    '{': 'map',
    '#{': 'set',
  };
  const stack: Array<{ open: string; items: Edn[]; start: number }> = [
    { open: '', items: [], start: 0 },
  ];
  for (const m of src.matchAll(tokens)) {
    const tok = m[0];
    const start = m.index!;
    const end = start + tok.length;
    const top = stack[stack.length - 1];
    if (/^[\s,]/.test(tok) || tok.startsWith(';')) {
      continue;
    }
    if (closers[tok]) {
      stack.push({ open: tok, items: [], start });
    } else if (/^[)\]}]$/.test(tok)) {
      if (stack.length === 1 || closers[top.open] !== tok) {
        throw new UnsupportedQueryError(`Unexpected ${tok} in the query`);
      }
      stack.pop();
      stack[stack.length - 1].items.push({
        t: kinds[top.open],
        items: top.items,
        start: top.start,
        end,
      } as Edn);
    } else if (m[1] !== undefined) {
      top.items.push({ t: 'str', v: m[1].replace(/\\(.)/g, '$1'), start, end });
    } else if (/^[+-]?\d+(\.\d+)?$/.test(tok)) {
      top.items.push({ t: 'num', v: Number(tok), start, end });
    } else {
      top.items.push({
        t: tok.startsWith(':') ? 'kw' : 'sym',
        v: tok,
        start,
        end,
      });
    }
  }
  if (stack.length > 1) {
    throw new UnsupportedQueryError('The query is missing a closing bracket');
  }
  const [form] = stack[0].items;
  if (!form) {
    throw new UnsupportedQueryError('The query is empty');
  }
  return form;
}

// ---- Entities and their attributes ----

type Entity =
  | { kind: 'block'; page: LogseqPage; block: LogseqBlock }
  | { kind: 'page'; page: LogseqPage };
type Value =
  | Entity
  | string
  | number
  | boolean
  | Set<unknown>
  | Map<string, unknown>;

const isEntity = (v: unknown): v is Entity =>
  typeof v === 'object' && v !== null && 'kind' in v;

const dayNumber = (date: Date) =>
  date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();

const unsupported = (what: string): never => {
  throw new UnsupportedQueryError(`${what} is not supported`);
};

class Graph {
  readonly blocks: Entity[] = [];
  readonly pages: Entity[] = [];
  private ofBlock = new Map<LogseqBlock, Entity>();
  private ofPage = new Map<LogseqPage, Entity>();
  private byKey = new Map<string, Entity>();

  constructor(pages: Iterable<LogseqPage>, private ctx: QueryContext) {
    for (const page of pages) {
      const entity: Entity = { kind: 'page', page };
      this.pages.push(entity);
      this.ofPage.set(page, entity);
      page.keys.forEach(k => this.byKey.set(ctx.canonical(k), entity));
      for (const block of page.blocks) {
        if (block.isPageProperties || /#\+BEGIN_QUERY/i.test(block.content)) {
          continue;
        }
        const b: Entity = { kind: 'block', page, block };
        this.blocks.push(b);
        this.ofBlock.set(block, b);
      }
    }
  }

  pageNamed(name: string): Entity | undefined {
    return this.byKey.get(this.ctx.canonical(pageKey(name)));
  }

  private refs(block: LogseqBlock): Entity[] {
    return [...block.refs]
      .map(k => this.byKey.get(this.ctx.canonical(k)))
      .filter(Boolean);
  }

  pathRefs(e: Extract<Entity, { kind: 'block' }>): Set<Entity> {
    const found = new Set<Entity>([this.ofPage.get(e.page)]);
    for (let b: LogseqBlock | null = e.block; b; b = b.parent) {
      this.refs(b).forEach(r => found.add(r));
    }
    return found;
  }

  /** The values of `attr` on `e`; empty when it has none */
  values(e: Entity, attr: string): Value[] {
    const props = (p: Record<string, string>) =>
      new Map(Object.entries(p).map(([k, v]) => [`:${k}`, clean(v)]));
    if (e.kind === 'page') {
      const { page } = e;
      switch (attr) {
        case ':block/name':
          return [page.name.toLowerCase()];
        case ':block/original-name':
          return [page.name];
        case ':block/journal?':
          return [page.journalDate !== null];
        case ':block/journal-day':
          return page.journalDate ? [dayNumber(page.journalDate)] : [];
        case ':block/properties':
          return [props(page.properties)];
      }
      return BLOCK_ATTRS.has(attr) ? [] : unsupported(attr);
    }
    const { block, page } = e;
    switch (attr) {
      case ':block/marker':
        return block.marker ? [block.marker] : [];
      case ':block/priority':
        return block.priority ? [block.priority] : [];
      case ':block/content':
        return [
          [
            block.marker,
            block.priority && `[#${block.priority}]`,
            block.content,
          ]
            .filter(Boolean)
            .join(' '),
        ];
      case ':block/page':
        return [this.ofPage.get(page)];
      case ':block/parent':
        return [
          (block.parent && this.ofBlock.get(block.parent)) ??
            this.ofPage.get(page),
        ];
      case ':block/refs':
        return this.refs(block);
      case ':block/path-refs':
        return [...this.pathRefs(e)];
      case ':block/scheduled':
        return block.scheduled ? [dayNumber(block.scheduled.date)] : [];
      case ':block/deadline':
        return block.deadline ? [dayNumber(block.deadline.date)] : [];
      case ':block/properties':
        return [props(block.properties)];
      case ':block/uuid':
        return block.properties.id ? [block.properties.id] : [];
    }
    return PAGE_ATTRS.has(attr) ? [] : unsupported(attr);
  }
}

const BLOCK_ATTRS = new Set([
  ':block/marker',
  ':block/priority',
  ':block/content',
  ':block/page',
  ':block/parent',
  ':block/refs',
  ':block/path-refs',
  ':block/scheduled',
  ':block/deadline',
  ':block/uuid',
]);
const PAGE_ATTRS = new Set([
  ':block/name',
  ':block/original-name',
  ':block/journal?',
  ':block/journal-day',
]);

const clean = (v: string) => v.trim().replace(/^#?\[\[|\]\]$|^#|^"|"$/g, '');

// ---- Evaluation ----

type Binding = Map<string, Value>;

const isVar = (e: Edn): boolean => e.t === 'sym' && e.v.startsWith('?');
const isBlank = (e: Edn): boolean => e.t === 'sym' && e.v === '_';

function same(a: unknown, b: unknown): boolean {
  if (typeof a === 'string' && typeof b === 'string') {
    return a === b;
  }
  return a === b;
}

class Evaluator {
  constructor(private graph: Graph) {}

  private value(e: Edn, b: Binding): Value {
    switch (e.t) {
      case 'sym':
        if (isVar(e)) {
          if (!b.has(e.v)) {
            throw new UnsupportedQueryError(
              `${e.v} is used before anything binds it`
            );
          }
          return b.get(e.v);
        }
        if (e.v === 'true' || e.v === 'false') {
          return e.v === 'true';
        }
        return unsupported(e.v);
      case 'set':
        return new Set(e.items.map(i => this.value(i, b)));
      case 'list':
      case 'vector':
      case 'map':
        return unsupported(`A ${e.t} as a value`);
      default:
        return e.v;
    }
  }

  /** Binds `e` to `v` in `b`, or checks it matches; null when it does not */
  private unify(e: Edn, v: Value, b: Binding): Binding | null {
    if (isBlank(e)) {
      return b;
    }
    if (isVar(e)) {
      const name = (e as Sym).v;
      if (b.has(name)) {
        return same(b.get(name), v) ? b : null;
      }
      return new Map(b).set(name, v);
    }
    return same(this.value(e, b), v) ? b : null;
  }

  /** The entities `e` may stand for: its binding, or all of `pool` */
  private candidates(e: Edn, b: Binding, pool: Entity[]): Entity[] {
    if (isVar(e) && b.has((e as Sym).v)) {
      const v = b.get((e as Sym).v);
      return isEntity(v) ? [v] : [];
    }
    return pool;
  }

  run(clauses: Edn[], bindings: Binding[]): Binding[] {
    return clauses.reduce((acc, clause) => this.clause(clause, acc), bindings);
  }

  private clause(c: Edn, bindings: Binding[]): Binding[] {
    if (c.t === 'vector') {
      const [first] = c.items;
      if (first?.t === 'list') {
        return c.items.length === 2
          ? this.call(first, c.items[1], bindings)
          : bindings.filter(b => this.predicate(first, b));
      }
      return this.pattern(c.items, bindings);
    }
    if (c.t === 'list' && c.items[0]?.t === 'sym') {
      return this.rule(c.items[0].v, c.items.slice(1), bindings);
    }
    return unsupported(`The clause ${JSON.stringify((c as any).v ?? c.t)}`);
  }

  private pattern([e, a, v]: Edn[], bindings: Binding[]): Binding[] {
    if (!e || a?.t !== 'kw') {
      return unsupported('A pattern without an attribute');
    }
    const pool = PAGE_ATTRS.has(a.v)
      ? this.graph.pages
      : BLOCK_ATTRS.has(a.v)
      ? this.graph.blocks
      : [...this.graph.blocks, ...this.graph.pages];
    const out: Binding[] = [];
    for (const b of bindings) {
      for (const entity of this.candidates(e, b, pool)) {
        const withE = this.unify(e, entity, b);
        if (!withE) continue;
        for (const value of this.graph.values(entity, a.v)) {
          const done = v ? this.unify(v, value, withE) : withE;
          if (done) out.push(done);
        }
      }
    }
    return out;
  }

  private predicate(call: Extract<Edn, { t: 'list' }>, b: Binding): boolean {
    const [fn, ...args] = call.items;
    const vals = args.map(a => this.value(a, b));
    const name = fn.t === 'sym' ? fn.v : '';
    const str = (i: number) => String(vals[i] ?? '');
    switch (name) {
      case 'contains?':
        return vals[0] instanceof Set
          ? [...vals[0]].some(x => same(x, vals[1]))
          : vals[0] instanceof Map
          ? vals[0].has(String(vals[1]))
          : false;
      case '=':
        return vals.every(v => same(v, vals[0]));
      case 'not=':
        return !vals.every(v => same(v, vals[0]));
      case '<':
      case '>':
      case '<=':
      case '>=':
        return vals.every((v, i) => {
          if (i === 0) return true;
          const [x, y] = [vals[i - 1] as any, v as any];
          return name === '<'
            ? x < y
            : name === '>'
            ? x > y
            : name === '<='
            ? x <= y
            : x >= y;
        });
      case 'clojure.string/includes?':
        return str(0).includes(str(1));
      case 'clojure.string/starts-with?':
        return str(0).startsWith(str(1));
      case 'clojure.string/ends-with?':
        return str(0).endsWith(str(1));
    }
    return unsupported(`(${name} …)`);
  }

  private call(
    call: Extract<Edn, { t: 'list' }>,
    out: Edn,
    bindings: Binding[]
  ): Binding[] {
    const [fn, ...args] = call.items;
    const name = fn.t === 'sym' ? fn.v : '';
    const result = (b: Binding): Value | undefined => {
      const vals = args.map(a => this.value(a, b));
      switch (name) {
        case 'get':
          return vals[0] instanceof Map
            ? (vals[0].get(String(vals[1])) as Value) ?? vals[2]
            : vals[2];
        case 'str':
          return vals.map(v => String(v)).join('');
        case 'clojure.string/lower-case':
          return String(vals[0]).toLowerCase();
      }
      return unsupported(`(${name} …)`);
    };
    return bindings.flatMap(b => {
      const v = result(b);
      const done = v === undefined ? null : this.unify(out, v, b);
      return done ? [done] : [];
    });
  }

  private blocksOf(e: Edn, b: Binding) {
    return this.candidates(e, b, this.graph.blocks).filter(
      (x): x is Extract<Entity, { kind: 'block' }> => x.kind === 'block'
    );
  }

  private filterBlocks(
    e: Edn,
    bindings: Binding[],
    test: (x: Extract<Entity, { kind: 'block' }>, b: Binding) => boolean
  ): Binding[] {
    return bindings.flatMap(b =>
      this.blocksOf(e, b)
        .filter(x => test(x, b))
        .map(x => this.unify(e, x, b))
        .filter(Boolean)
    );
  }

  private rule(name: string, args: Edn[], bindings: Binding[]): Binding[] {
    const text = (e: Edn, b: Binding) => String(this.value(e, b));
    const inSet = (e: Edn, b: Binding, x: string | undefined) => {
      const v = this.value(e, b);
      return x !== undefined && (v instanceof Set ? v.has(x) : v === x);
    };
    switch (name) {
      case 'and':
        return this.run(args, bindings);
      case 'or':
        return args.flatMap(branch => this.run([branch], bindings));
      case 'not':
        return bindings.filter(b => this.run(args, [b]).length === 0);
      case 'task':
        return this.filterBlocks(args[0], bindings, (x, b) =>
          inSet(args[1], b, x.block.marker)
        );
      case 'priority':
        return this.filterBlocks(args[0], bindings, (x, b) =>
          inSet(args[1], b, x.block.priority)
        );
      case 'page-ref':
        return this.filterBlocks(args[0], bindings, (x, b) => {
          const target = this.graph.pageNamed(text(args[1], b));
          return !!target && this.graph.pathRefs(x).has(target);
        });
      case 'page':
        return this.filterBlocks(args[0], bindings, (x, b) => {
          const target = this.graph.pageNamed(text(args[1], b));
          return !!target && target.page === x.page;
        });
      case 'property':
        return this.filterBlocks(args[0], bindings, (x, b) =>
          propertyHas(
            x.block.properties[text(args[1], b).replace(/^:/, '')],
            args[2] && text(args[2], b)
          )
        );
      case 'page-property':
        return bindings.flatMap(b =>
          this.candidates(args[0], b, this.graph.pages)
            .filter(
              x =>
                x.kind === 'page' &&
                propertyHas(
                  x.page.properties[text(args[1], b).replace(/^:/, '')],
                  args[2] && text(args[2], b)
                )
            )
            .map(x => this.unify(args[0], x, b))
            .filter(Boolean)
        );
      case 'between':
        return this.filterBlocks(args[0], bindings, (x, b) => {
          const day = x.page.journalDate && dayNumber(x.page.journalDate);
          return (
            !!day &&
            day >= Number(this.value(args[1], b)) &&
            day <= Number(this.value(args[2], b))
          );
        });
    }
    return unsupported(name);
  }
}

// ---- The query map ----

function mapGet(map: Extract<Edn, { t: 'map' }>, key: string): Edn | undefined {
  for (let i = 0; i + 1 < map.items.length; i += 2) {
    const k = map.items[i];
    if (k.t === 'kw' && k.v === key) {
      return map.items[i + 1];
    }
  }
  return undefined;
}

function sections(query: Extract<Edn, { t: 'vector' }>) {
  const found: Record<string, Edn[]> = {};
  let current = '';
  for (const item of query.items) {
    if (item.t === 'kw') {
      current = item.v;
      found[current] = [];
    } else if (current) {
      found[current].push(item);
    }
  }
  return found;
}

function inputValue(
  input: Edn,
  ctx: QueryContext,
  currentPage: string | undefined
): Value {
  if (input.t !== 'kw') {
    return input.t === 'str' || input.t === 'num'
      ? input.v
      : unsupported('That input');
  }
  const word = input.v.slice(1);
  if (word === 'current-page' || word === 'query-page') {
    if (!currentPage) {
      throw new UnsupportedQueryError(`:${word} needs the page it is on`);
    }
    return currentPage.toLowerCase();
  }
  if (/^(today|yesterday|tomorrow|[+-]?\d+[dwmy])$/.test(word)) {
    return dayNumber(dateOf(word, ctx));
  }
  return unsupported(input.v);
}

/**
 * Runs what is inside `#+BEGIN_QUERY`: a simple query given as `:query`, or
 * Datalog with Logseq's usual attributes and rules. Whatever would change the
 * result in ways it cannot follow, such as `:result-transform`, throws
 * {@link UnsupportedQueryError} rather than give a wrong answer.
 */
export function runAdvancedQuery<P extends LogseqPage>(
  source: string,
  pages: Iterable<P>,
  ctx: QueryContext,
  currentPage?: string
): Array<QueryResult<P>> {
  const form = readEdn(source);
  if (form.t !== 'map') {
    return unsupported('A query that is not a {…} map');
  }
  for (const key of [':result-transform', ':rules']) {
    if (mapGet(form, key)) {
      unsupported(key);
    }
  }
  const query = mapGet(form, ':query');
  if (!query) {
    throw new UnsupportedQueryError('The query has no :query');
  }
  if (query.t === 'str') {
    return runQuery(query.v, pages, ctx);
  }
  if (query.t === 'list') {
    return runQuery(source.slice(query.start, query.end), pages, ctx);
  }
  if (query.t !== 'vector') {
    return unsupported('That kind of :query');
  }

  const parts = sections(query);
  const [find] = parts[':find'] ?? [];
  const findVar =
    find?.t === 'sym' && isVar(find)
      ? find.v
      : find?.t === 'list' &&
        find.items[0]?.t === 'sym' &&
        find.items[0].v === 'pull' &&
        find.items[1]?.t === 'sym'
      ? find.items[1].v
      : unsupported(':find other than ?b or (pull ?b [*])');
  const inputs = (mapGet(form, ':inputs') as any)?.items ?? [];
  let start: Binding = new Map();
  (parts[':in'] ?? [])
    .filter(e => !(e.t === 'sym' && e.v === '$'))
    .forEach((e, i) => {
      if (!isVar(e) || !inputs[i]) {
        unsupported(':in without a matching input');
      }
      start = new Map(start).set(
        (e as any).v,
        inputValue(inputs[i], ctx, currentPage)
      );
    });

  const graph = new Graph(pages, ctx);
  const bindings = new Evaluator(graph).run(parts[':where'] ?? [], [start]);
  const seen = new Set<Value>();
  const results: Array<QueryResult<P>> = [];
  for (const b of bindings) {
    const v = b.get(findVar);
    if (!isEntity(v)) {
      return unsupported('A query that finds values rather than blocks');
    }
    if (!seen.has(v)) {
      seen.add(v);
      results.push({
        page: v.page as P,
        block: v.kind === 'block' ? v.block : null,
      });
    }
  }
  return results.sort(byJournalThenName);
}
