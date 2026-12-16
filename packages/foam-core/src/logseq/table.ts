/** A Markdown table, which in Logseq can start on the line of a bullet */
export interface MarkdownTable {
  startLine: number;
  endLine: number;
  /** What stands before the table on its first line, and on the others */
  firstPrefix: string;
  prefix: string;
  alignments: Alignment[];
  /** Header first; the line of dashes is left out */
  rows: string[][];
}
type Alignment = 'left' | 'center' | 'right' | 'none';

const ROW = /^(\s*(?:-\s+)?)(\|.*)$/;
const DIVIDER = /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

/** Splits at pipes that no backslash escapes, as GitHub's tables do */
function cellsOf(row: string): string[] {
  const cells: string[] = [];
  let cell = '';
  for (let i = 0; i < row.length; i++) {
    if (row[i] === '\\' && i + 1 < row.length) {
      cell += row[i] + row[++i];
    } else if (row[i] === '|') {
      cells.push(cell);
      cell = '';
    } else {
      cell += row[i];
    }
  }
  if (cell.trim()) {
    cells.push(cell);
  }
  return cells.slice(1).map(c => c.trim());
}

export function findTable(lines: string[], line: number): MarkdownTable | null {
  if (!ROW.test(lines[line] ?? '')) {
    return null;
  }
  const isBullet = (i: number) => /^\s*-\s/.test(lines[i]);
  let start = line;
  while (start > 0 && !isBullet(start) && ROW.test(lines[start - 1])) {
    start--;
  }
  let end = line;
  while (
    end + 1 < lines.length &&
    ROW.test(lines[end + 1]) &&
    !isBullet(end + 1)
  ) {
    end++;
  }
  const parts = lines.slice(start, end + 1).map(l => ROW.exec(l)!);
  if (parts.length < 2 || !DIVIDER.test(parts[1][2].trim())) {
    return null;
  }
  const firstPrefix = parts[0][1];
  return {
    startLine: start,
    endLine: end,
    firstPrefix,
    prefix: parts[1][1],
    alignments: cellsOf(parts[1][2].trim()).map(c =>
      c.startsWith(':')
        ? c.endsWith(':') && c.length > 1
          ? 'center'
          : 'left'
        : c.endsWith(':')
        ? 'right'
        : 'none'
    ),
    rows: parts.filter((_, i) => i !== 1).map(p => cellsOf(p[2].trim())),
  };
}

/** Columns a text takes up, East Asian characters and emoji taking two */
export function displayWidth(text: string): number {
  let width = 0;
  for (const c of text.normalize('NFC')) {
    if (/\p{Mark}|\u200d|\ufe0f/u.test(c)) {
      continue;
    }
    width +=
      /\p{Emoji_Presentation}|\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}|[\uff01-\uff60]/u.test(
        c
      )
        ? 2
        : 1;
  }
  return width;
}

export interface FormattedTable {
  lines: string[];
  /** Where the content of a cell starts and ends; row 0 is the header */
  cell: (
    row: number,
    column: number
  ) => { line: number; start: number; end: number };
  rowCount: number;
  columnCount: number;
}

export function formatTable(table: MarkdownTable): FormattedTable {
  const columnCount = Math.max(
    table.alignments.length,
    ...table.rows.map(r => r.length)
  );
  const cellAt = (row: number, column: number) => table.rows[row][column] ?? '';
  const widths = Array.from({ length: columnCount }, (_, c) =>
    Math.max(3, ...table.rows.map((_r, r) => displayWidth(cellAt(r, c))))
  );
  const alignment = (c: number): Alignment => table.alignments[c] ?? 'none';
  const before = (row: number, c: number) => {
    const space = widths[c] - displayWidth(cellAt(row, c));
    return alignment(c) === 'right'
      ? space
      : alignment(c) === 'center'
      ? Math.floor(space / 2)
      : 0;
  };
  const render = (row: number) =>
    '|' +
    widths
      .map((w, c) => {
        const text = cellAt(row, c);
        const left = before(row, c);
        const right = w - displayWidth(text) - left;
        return ` ${' '.repeat(left)}${text}${' '.repeat(right)} |`;
      })
      .join('');
  const divider =
    '|' +
    widths
      .map((w, c) => {
        const a = alignment(c);
        const left = a === 'left' || a === 'center' ? ':' : '-';
        const right = a === 'right' || a === 'center' ? ':' : '-';
        return ` ${left}${'-'.repeat(w - 2)}${right} |`;
      })
      .join('');
  const prefixOf = (row: number) =>
    row === 0 ? table.firstPrefix : table.prefix;
  return {
    rowCount: table.rows.length,
    columnCount,
    lines: table.rows.flatMap((_, row) =>
      row === 0
        ? [prefixOf(0) + render(0), table.prefix + divider]
        : [prefixOf(row) + render(row)]
    ),
    cell: (row, column) => {
      let start = prefixOf(row).length + 2;
      for (let c = 0; c < column; c++) {
        const text = cellAt(row, c);
        start += text.length + (widths[c] - displayWidth(text)) + 3;
      }
      start += before(row, column);
      return {
        line: table.startLine + (row === 0 ? 0 : row + 1),
        start,
        end: start + cellAt(row, column).length,
      };
    },
  };
}

/** Row and column of the cell at a position; the dashes count as the header */
export function cellAtPosition(
  table: MarkdownTable,
  lineText: string,
  line: number,
  character: number
): { row: number; column: number } {
  let pipes = 0;
  const from = lineText.indexOf('|');
  for (let i = from; i < Math.min(character, lineText.length); i++) {
    if (lineText[i] === '\\') {
      i++;
    } else if (lineText[i] === '|') {
      pipes++;
    }
  }
  const row = Math.max(0, line - table.startLine - 1);
  return {
    row,
    column: Math.max(0, Math.min(pipes, table.rows[row].length) - 1),
  };
}
