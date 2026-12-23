import {
  formatPlanningDate,
  parsePlanningInput,
  setPlanning,
} from './planning';

// A Saturday
const TODAY = new Date(2026, 11, 19);
const day = (text: string) => {
  const found = parsePlanningInput(text, TODAY);
  return found && formatPlanningDate(found);
};

describe('planning dates', () => {
  it('reads dates as typed', () => {
    expect(day('2026-12-24')).toEqual('2026-12-24 Thu');
    expect(day('24.12.')).toEqual('2026-12-24 Thu');
    expect(day('24.12.2027')).toEqual('2027-12-24 Fri');
    expect(day('24.12.27')).toEqual('2027-12-24 Fri');
    expect(day('today')).toEqual('2026-12-19 Sat');
    expect(day('Tomorrow')).toEqual('2026-12-20 Sun');
  });

  it('counts days, weeks and months from today', () => {
    expect(day('+3d')).toEqual('2026-12-22 Tue');
    expect(day('+2w')).toEqual('2027-01-02 Sat');
    expect(day('+1m')).toEqual('2027-01-19 Tue');
  });

  it('takes the next weekday after today, and a day already past as next year', () => {
    expect(day('mon')).toEqual('2026-12-21 Mon');
    expect(day('saturday')).toEqual('2026-12-26 Sat');
    expect(day('1.3.')).toEqual('2027-03-01 Mon');
  });

  it('keeps a time', () => {
    expect(day('tomorrow 9:30')).toEqual('2026-12-20 Sun 09:30');
    expect(day('2026-12-24 18:00')).toEqual('2026-12-24 Thu 18:00');
  });

  it('refuses what is not a date', () => {
    for (const text of [
      '',
      'soon',
      '31.2.',
      '2026-13-01',
      'mo',
      'today 25:00',
    ]) {
      expect(parsePlanningInput(text, TODAY)).toBeNull();
    }
  });
});

describe('setting planning dates', () => {
  const apply = (text: string, line: number, edit = setPlanningEdit) => {
    const lines = text.split('\n');
    const change = edit(lines, line);
    if (!change) {
      return null;
    }
    lines.splice(change.start, change.end - change.start + 1, ...change.lines);
    return lines.join('\n');
  };
  const christmas = { date: new Date(2026, 11, 24) };
  const setPlanningEdit = (lines: string[], line: number) =>
    setPlanning(lines, { line, character: 0 }, 'SCHEDULED', christmas);

  it('adds the date below the block’s first line, indented like its body', () => {
    expect(apply('- TODO Kaufen\n\t- TODO Brot', 1)).toEqual(
      '- TODO Kaufen\n\t- TODO Brot\n\t  SCHEDULED: <2026-12-24 Thu>'
    );
    expect(apply('- TODO Kaufen\n  more text', 1)).toEqual(
      '- TODO Kaufen\n  SCHEDULED: <2026-12-24 Thu>\n  more text'
    );
  });

  it('replaces the date of the same kind and keeps the other', () => {
    expect(
      apply(
        '- TODO A\n  SCHEDULED: <2026-12-01 Tue>\n  DEADLINE: <2026-12-31 Thu>',
        0
      )
    ).toEqual(
      '- TODO A\n  SCHEDULED: <2026-12-24 Thu>\n  DEADLINE: <2026-12-31 Thu>'
    );
    expect(
      apply(
        '- TODO A\n  DEADLINE: <2026-12-31 Thu> SCHEDULED: <2026-12-01 Tue 10:00>',
        0
      )
    ).toEqual(
      '- TODO A\n  SCHEDULED: <2026-12-24 Thu> DEADLINE: <2026-12-31 Thu>'
    );
  });

  it('removes a date, and its line when nothing is left', () => {
    const remove = (lines: string[], line: number) =>
      setPlanning(lines, { line, character: 0 }, 'DEADLINE', null);
    expect(
      apply('- TODO A\n  DEADLINE: <2026-12-31 Thu>\n- B', 0, remove)
    ).toEqual('- TODO A\n- B');
    expect(apply('- TODO A', 0, remove)).toBeNull();
  });

  it('keeps the cursor on the same text', () => {
    const lines = ['- TODO A', '  more', '  DEADLINE: <2026-12-31 Thu>', '- B'];
    expect(
      setPlanning(lines, { line: 1, character: 3 }, 'SCHEDULED', christmas)
        .cursor
    ).toEqual({ line: 2, character: 3 });
    expect(
      setPlanning(lines, { line: 3, character: 1 }, 'DEADLINE', null)
    ).toBeNull();
    expect(
      setPlanning(lines, { line: 2, character: 5 }, 'DEADLINE', null).cursor
    ).toEqual({ line: 1, character: 6 });
  });

  it('leaves page properties alone', () => {
    expect(apply('tags:: x\n\n- A', 0)).toBeNull();
  });
});
