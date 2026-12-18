/** What the extension needs to know from a graph's `logseq/config.edn` */
export interface LogseqConfig {
  journalTitleFormat: string;
  journalFileFormat: string;
  journalsDirectory: string;
  pagesDirectory: string;
  /** Files and folders Logseq ignores, relative to the graph */
  hidden: string[];
  /** The markers a task goes through */
  workflow: string[];
  /** Name of the template new journals start from */
  journalTemplate?: string;
  /** First day of a week, 0 for Monday to 6 for Sunday, as in Logseq */
  startOfWeek: number;
}

export const DEFAULT_LOGSEQ_CONFIG: LogseqConfig = {
  journalTitleFormat: 'MMM do, yyyy',
  journalFileFormat: 'yyyy_MM_dd',
  journalsDirectory: 'journals',
  pagesDirectory: 'pages',
  hidden: [],
  workflow: ['TODO', 'DOING', 'DONE'],
  startOfWeek: 0,
};

/** Blanks `;` comments, leaving those inside strings alone */
function withoutComments(edn: string): string {
  return edn.replace(/"(?:\\.|[^"\\])*"|;[^\n]*/g, m =>
    m.startsWith(';') ? '' : m
  );
}

/**
 * Reads the few settings needed with patterns rather than an EDN parser. A
 * setting that is missing, or not written as expected, keeps its default.
 */
export function parseLogseqConfig(edn: string): LogseqConfig {
  const text = withoutComments(edn);
  const read = (key: string, fallback: string) =>
    new RegExp(`:${key}\\s+"((?:\\\\.|[^"\\\\])+)"`).exec(text)?.[1] ??
    fallback;
  const hidden = /:hidden\s+\[([^\]]*)\]/.exec(text)?.[1] ?? '';
  const d = DEFAULT_LOGSEQ_CONFIG;
  return {
    journalTitleFormat: read('journal/page-title-format', d.journalTitleFormat),
    journalFileFormat: read('journal/file-name-format', d.journalFileFormat),
    journalsDirectory: read('journals-directory', d.journalsDirectory),
    pagesDirectory: read('pages-directory', d.pagesDirectory),
    hidden: Array.from(hidden.matchAll(/"([^"]+)"/g)).map(m =>
      m[1].replace(/^\/|\/$/g, '')
    ),
    workflow: /:preferred-workflow\s+:now\b/.test(text)
      ? ['LATER', 'NOW', 'DONE']
      : d.workflow,
    journalTemplate:
      /:default-templates\s*\{[^}]*:journals\s+"([^"]+)"/.exec(text)?.[1] ??
      undefined,
    startOfWeek: Number(/:start-of-week\s+([0-6])\b/.exec(text)?.[1] ?? 0),
  };
}
