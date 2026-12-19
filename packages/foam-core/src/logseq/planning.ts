import { PlanningDate, blockAt, parseBlocks } from './blocks';
import { OutlineEdit } from './outliner';

export type PlanningKind = 'SCHEDULED' | 'DEADLINE';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n: number) => String(n).padStart(2, '0');

const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** The date `<2026-12-24 Thu 09:30>` stands for, without the brackets */
export function formatPlanningDate({ date, time }: PlanningDate): string {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )} ${WEEKDAYS[date.getDay()]}`;
  return time ? `${day} ${time}` : day;
}

const validDate = (y: number, m: number, d: number) => {
  const date = new Date(y, m - 1, d);
  return date.getMonth() === m - 1 && date.getDate() === d ? date : null;
};

/**
 * A date as typed: `2026-12-24`, `24.12.`, `24.12.2026`, `+3d`, `+2w`, `+1m`,
 * `today`, `tomorrow` or a weekday (the next one after today), each optionally
 * followed by a time such as `9:30`.
 */
export function parsePlanningInput(
  text: string,
  today: Date
): PlanningDate | null {
  const m = /^(.*?)(?:\s+(\d{1,2}):(\d{2}))?$/.exec(text.trim());
  const day = m[1].trim().toLowerCase();
  if (m[2] && (Number(m[2]) > 23 || Number(m[3]) > 59)) {
    return null;
  }
  const time = m[2] ? `${pad(Number(m[2]))}:${m[3]}` : undefined;
  const start = addDays(today, 0);
  let date: Date | null = null;
  let match: RegExpExecArray | null;
  if (day === 'today') {
    date = start;
  } else if (day === 'tomorrow') {
    date = addDays(start, 1);
  } else if ((match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(day))) {
    date = validDate(+match[1], +match[2], +match[3]);
  } else if ((match = /^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})?$/.exec(day))) {
    const year = match[3]
      ? Number(match[3].length === 2 ? `20${match[3]}` : match[3])
      : start.getFullYear();
    date = validDate(year, +match[2], +match[1]);
    // A day without a year that has passed means next year's
    if (date && !match[3] && date < start) {
      date = validDate(year + 1, +match[2], +match[1]);
    }
  } else if ((match = /^\+(\d+)([dwm])$/.exec(day))) {
    const n = Number(match[1]);
    date =
      match[2] === 'm'
        ? new Date(start.getFullYear(), start.getMonth() + n, start.getDate())
        : addDays(start, match[2] === 'w' ? n * 7 : n);
  } else {
    const weekday = WEEKDAYS.findIndex(w => day.startsWith(w.toLowerCase()));
    if (weekday >= 0 && day.length >= 3) {
      date = addDays(start, ((weekday - start.getDay() + 6) % 7) + 1);
    }
  }
  return date ? { date, time } : null;
}

const PLANNING_PART = (kind: PlanningKind) =>
  new RegExp(`\\s*${kind}:\\s*<[^>]*>`);
const PLANNING_LINE = /^\s*(?:(?:SCHEDULED|DEADLINE):\s*<[^>]*>\s*)+$/;

/**
 * The edit that sets, or with `date` null removes, the `SCHEDULED:` or
 * `DEADLINE:` date of the block the cursor is in. A new date goes on its own
 * line after the block's first line, as Logseq writes it.
 */
export function setPlanning(
  lines: string[],
  cursor: { line: number; character: number },
  kind: PlanningKind,
  date: PlanningDate | null
): OutlineEdit | null {
  const block = blockAt(parseBlocks(lines.join('\n')), cursor.line);
  if (!block || block.isPageProperties) {
    return null;
  }
  const part = PLANNING_PART(kind);
  const value = date ? `${kind}: <${formatPlanningDate(date)}>` : '';
  for (let i = block.line + 1; i <= block.endLine; i++) {
    if (PLANNING_LINE.test(lines[i]) && part.test(lines[i])) {
      const indent = /^\s*/.exec(lines[i])[0];
      const updated = [value, lines[i].replace(part, '').trim()]
        .filter(Boolean)
        .join(' ');
      if (updated) {
        return { start: i, end: i, lines: [indent + updated], cursor };
      }
      // The line goes, taken together with the one before it
      const moved =
        cursor.line === i
          ? { line: i - 1, character: lines[i - 1].length }
          : cursor.line > i
          ? { line: cursor.line - 1, character: cursor.character }
          : cursor;
      return { start: i - 1, end: i, lines: [lines[i - 1]], cursor: moved };
    }
  }
  if (!date) {
    return null;
  }
  const bullet = /^([\t ]*)-[\t ]/.exec(lines[block.line]);
  const indent = bullet
    ? `${bullet[1]}  `
    : /^[\t ]*/.exec(lines[block.line])[0];
  return {
    start: block.line,
    end: block.line,
    lines: [lines[block.line], indent + value],
    cursor:
      cursor.line > block.line
        ? { line: cursor.line + 1, character: cursor.character }
        : cursor,
  };
}
