import { LogseqBlock } from './blocks';
import { LogseqPage } from './query';

export interface AgendaEntry<P extends LogseqPage> {
  page: P;
  block: LogseqBlock;
  kind: 'scheduled' | 'deadline';
  date: Date;
  time?: string;
}

export interface AgendaGroup<P extends LogseqPage> {
  /** `overdue`, a day, or `later` */
  kind: 'overdue' | 'day' | 'later';
  /** The day, for `day` groups */
  date?: Date;
  entries: Array<AgendaEntry<P>>;
}

const CLOSED = ['DONE', 'CANCELED', 'CANCELLED'];
const DAY = 24 * 60 * 60 * 1000;
const startOf = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/**
 * Open blocks with a `SCHEDULED:` or `DEADLINE:` date: what is overdue, then
 * each of the next `days` days that has something, then everything later.
 */
export function buildAgenda<P extends LogseqPage>(
  pages: Iterable<P>,
  today: Date,
  days = 14
): Array<AgendaGroup<P>> {
  const start = startOf(today);
  const overdue: Array<AgendaEntry<P>> = [];
  const later: Array<AgendaEntry<P>> = [];
  const byDay = new Map<number, Array<AgendaEntry<P>>>();
  for (const page of pages) {
    for (const block of page.blocks) {
      if (block.marker && CLOSED.includes(block.marker)) {
        continue;
      }
      for (const kind of ['scheduled', 'deadline'] as const) {
        const planned = block[kind];
        if (!planned) {
          continue;
        }
        const entry = { page, block, kind, ...planned };
        const day = startOf(planned.date);
        if (day < start) {
          overdue.push(entry);
        } else if (day < start + days * DAY) {
          byDay.set(day, [...(byDay.get(day) ?? []), entry]);
        } else {
          later.push(entry);
        }
      }
    }
  }
  const order = (a: AgendaEntry<P>, b: AgendaEntry<P>) =>
    a.date.getTime() - b.date.getTime() ||
    (a.time ?? '99').localeCompare(b.time ?? '99') ||
    (a.kind === b.kind ? 0 : a.kind === 'deadline' ? -1 : 1) ||
    a.page.name.localeCompare(b.page.name) ||
    a.block.line - b.block.line;
  const groups: Array<AgendaGroup<P>> = [];
  if (overdue.length) {
    groups.push({ kind: 'overdue', entries: overdue.sort(order) });
  }
  for (const day of [...byDay.keys()].sort((a, b) => a - b)) {
    groups.push({
      kind: 'day',
      date: new Date(day),
      entries: byDay.get(day).sort(order),
    });
  }
  if (later.length) {
    groups.push({ kind: 'later', entries: later.sort(order) });
  }
  return groups;
}

/**
 * The weeks of a month, each of seven days, from the first week the month
 * touches to the last. `startOfWeek` counts as in Logseq: 0 is Monday.
 */
export function monthWeeks(
  year: number,
  month: number,
  startOfWeek = 0
): Date[][] {
  const first = new Date(year, month, 1);
  const weekday = (startOfWeek + 1) % 7;
  const offset = (first.getDay() - weekday + 7) % 7;
  const weeks: Date[][] = [];
  let day = 1 - offset;
  while (
    weeks.length === 0 ||
    new Date(year, month, day).getMonth() === month
  ) {
    weeks.push(
      Array.from({ length: 7 }, (_, i) => new Date(year, month, day + i))
    );
    day += 7;
  }
  return weeks;
}
