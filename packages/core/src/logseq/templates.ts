import { LogseqBlock } from './blocks';
import { formatTimestamp } from './dates';

export interface TemplateContext {
  now: Date;
  /** Name of the page the template goes into */
  currentPage: string;
  journalTitle: (date: Date) => string;
}

const WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

/** The date a phrase names, such as `today` or `next monday` */
function dateOf(phrase: string, now: Date): Date | null {
  const at = (days: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  const named = { today: 0, yesterday: -1, tomorrow: 1 }[phrase];
  if (named !== undefined) {
    return at(named);
  }
  const m = /^(last|next|this) (\w+)$/.exec(phrase);
  const day = m ? WEEKDAYS.indexOf(m[2]) : -1;
  if (day < 0) {
    return null;
  }
  const diff = day - now.getDay();
  if (m[1] === 'next') {
    return at(diff > 0 ? diff : diff + 7);
  }
  if (m[1] === 'last') {
    return at(diff < 0 ? diff : diff - 7);
  }
  return at(diff);
}

/**
 * Fills in Logseq's dynamic variables: `<% today %>`, `<% yesterday %>`,
 * `<% tomorrow %>`, `<% time %>`, `<% current page %>` and weekdays such as
 * `<% next monday %>`. Others stay as they are.
 */
export function expandDynamicVariables(
  text: string,
  ctx: TemplateContext
): string {
  return text.replace(/<%\s*(.*?)\s*%>/g, (whole, raw: string) => {
    const phrase = raw.toLowerCase().replace(/\s+/g, ' ');
    if (phrase === 'time' || phrase === 'current time') {
      return formatTimestamp(ctx.now, 'HH:mm');
    }
    if (phrase === 'current page') {
      return `[[${ctx.currentPage}]]`;
    }
    const date = dateOf(phrase, ctx.now);
    return date ? `[[${ctx.journalTitle(date)}]]` : whole;
  });
}

const OWN_PROPERTY = /^\s*(?:- )?(template|template-including-parent|id)::/i;

/**
 * The lines a template block puts in, indented by `indent`. As in Logseq,
 * the block itself comes along unless `template-including-parent:: false`.
 */
export function templateLines(
  source: string,
  block: LogseqBlock,
  indent: string
): string[] {
  const all = source.split(/\r?\n/);
  const withParent = block.properties['template-including-parent'] !== 'false';
  const first = withParent ? block.line : block.endLine + 1;
  const lines = all
    .slice(first, block.treeEndLine + 1)
    .filter(line => line.trim() !== '' && !OWN_PROPERTY.test(line));
  if (!lines.length) {
    return [];
  }
  const base = /^[\t ]*/.exec(lines[0])[0];
  return lines.map(
    line =>
      indent +
      (line.startsWith(base) ? line.slice(base.length) : line.trimStart())
  );
}
