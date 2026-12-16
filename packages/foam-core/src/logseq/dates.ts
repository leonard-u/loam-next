/**
 * Journal dates in the formats Logseq offers, e.g. `MMM do, yyyy` or
 * `yyyy-MM-dd EEEE`. Month and day names are English, as Logseq writes them.
 */
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const TOKEN = /yyyy|yy|MMMM|MMM|MM|M|do|dd|d|EEEE|EEE|EE|E/g;

const pad = (n: number) => String(n).padStart(2, '0');

const ordinal = (n: number) => {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${suffix}`;
};

export function formatJournalDate(date: Date, format: string): string {
  const day = DAYS[date.getDay()];
  const month = MONTHS[date.getMonth()];
  return format.replace(TOKEN, token => {
    switch (token) {
      case 'yyyy':
        return String(date.getFullYear()).padStart(4, '0');
      case 'yy':
        return String(date.getFullYear()).slice(-2);
      case 'MMMM':
        return month;
      case 'MMM':
        return month.slice(0, 3);
      case 'MM':
        return pad(date.getMonth() + 1);
      case 'M':
        return String(date.getMonth() + 1);
      case 'do':
        return ordinal(date.getDate());
      case 'dd':
        return pad(date.getDate());
      case 'd':
        return String(date.getDate());
      case 'EEEE':
        return day;
      default:
        return day.slice(0, 3);
    }
  });
}

/**
 * Reads back a date written in `format`. `null` when the text is something
 * else, names a day that does not exist, or the wrong weekday.
 */
export function parseJournalDate(text: string, format: string): Date | null {
  const fields: string[] = [];
  let pattern = '';
  let last = 0;
  const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const m of format.matchAll(TOKEN)) {
    pattern += literal(format.slice(last, m.index));
    last = m.index! + m[0].length;
    fields.push(m[0]);
    pattern +=
      m[0] === 'yyyy'
        ? '(\\d{4})'
        : ['yy', 'MM', 'dd'].includes(m[0])
        ? '(\\d{2})'
        : ['M', 'd'].includes(m[0])
        ? '(\\d{1,2})'
        : m[0] === 'do'
        ? '(\\d{1,2})(?:st|nd|rd|th)'
        : '([a-z]+)';
  }
  pattern += literal(format.slice(last));
  const match = new RegExp(`^${pattern}$`, 'i').exec(text.trim());
  if (!match) {
    return null;
  }
  let year: number, month: number, day: number;
  fields.forEach((field, i) => {
    const value = match[i + 1];
    if (field === 'yyyy') year = Number(value);
    else if (field === 'yy') year = 2000 + Number(value);
    else if (field === 'MM' || field === 'M') month = Number(value) - 1;
    else if (field === 'MMM' || field === 'MMMM') {
      month = MONTHS.findIndex(
        m => m.slice(0, 3).toLowerCase() === value.slice(0, 3).toLowerCase()
      );
    } else if (field.startsWith('d')) day = Number(value);
  });
  if (year === undefined || month === undefined || day === undefined) {
    return null;
  }
  const date = new Date(year, month, day);
  // Rules out 31 February, month names that do not exist and wrong weekdays
  return formatJournalDate(date, format).toLowerCase() ===
    text.trim().toLowerCase()
    ? date
    : null;
}

/**
 * Writes a time in a format of date tokens plus `HH`, `H`, `hh`, `h`, `mm`,
 * `ss` and `a`. Text in single quotes is taken as it is: `HH:mm 'Uhr'`.
 */
export function formatTimestamp(date: Date, format: string): string {
  const hours = date.getHours();
  const time: Record<string, string> = {
    HH: pad(hours),
    H: String(hours),
    hh: pad(hours % 12 || 12),
    h: String(hours % 12 || 12),
    mm: pad(date.getMinutes()),
    ss: pad(date.getSeconds()),
    a: hours < 12 ? 'AM' : 'PM',
  };
  return format.replace(
    new RegExp(`'([^']*)'|HH|H|hh|h|mm|ss|a|${TOKEN.source}`, 'g'),
    (token, quoted) =>
      quoted !== undefined
        ? quoted || "'"
        : time[token] ?? formatJournalDate(date, token)
  );
}
