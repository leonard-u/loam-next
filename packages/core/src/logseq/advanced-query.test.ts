import { parseBlocks } from './blocks';
import { findAdvancedQueries, runAdvancedQuery } from './advanced-query';
import { pageKey } from './page-name';
import { parsePageProperties } from './parser-plugin';
import { LogseqPage } from './query';

const page = (name: string, text: string, journalDate: Date = null) =>
  ({
    name,
    keys: new Set([pageKey(name)]),
    journalDate,
    properties: Object.fromEntries(
      parsePageProperties(text).map(p => [p.key, p.value])
    ),
    blocks: parseBlocks(text),
  } as LogseqPage);

const pages = [
  page(
    'Projekt/A',
    'type:: projekt\n\n- TODO eins [[X]]\n\t- DOING zwei\n- DONE drei #X\n- TODO [#A] wichtig\n  owner:: [[Leo]]'
  ),
  page('X', '- über X'),
  page('Leo', '- Leo selbst'),
  page(
    '2026-12-15',
    '- TODO fünf\n  SCHEDULED: <2026-12-18 Fri>',
    new Date(2026, 11, 15)
  ),
  page('2026-11-01', '- sechs [[X]]', new Date(2026, 10, 1)),
];
const ctx = {
  today: new Date(2026, 11, 16),
  canonical: (k: string) => k,
  parseJournalTitle: () => null,
};
const run = (query: string, currentPage?: string) =>
  runAdvancedQuery(query, pages, ctx, currentPage).map(
    r => r.block?.content ?? r.page.name
  );

describe('advanced queries', () => {
  it('finds query blocks in a page', () => {
    const lines = [
      '- Aufgaben',
      '  #+BEGIN_QUERY',
      '  {:title "Offen"',
      '   :query (task TODO)}',
      '  #+END_QUERY',
      '- danach',
    ];
    expect(findAdvancedQueries(lines)).toEqual([
      { start: 1, end: 4, text: '{:title "Offen"\n :query (task TODO)}' },
    ]);
  });

  it('runs a simple query given as a string or a list', () => {
    expect(run('{:query "(task DONE)"}')).toEqual(['drei #X']);
    expect(run('{:title "x" :query (and (task TODO) [[X]])}')).toEqual([
      'eins [[X]]',
    ]);
  });

  it('runs Datalog over blocks', () => {
    expect(
      run(`{:query [:find (pull ?b [*])
        :where
        [?b :block/marker ?m]
        [(contains? #{"TODO" "DOING"} ?m)]]}`)
    ).toEqual(['fünf', 'eins [[X]]', 'zwei', 'wichtig']);
    expect(
      run(`{:query [:find (pull ?b [*])
        :where [?b :block/priority "A"]]}`)
    ).toEqual(['wichtig']);
    expect(
      run(`{:query [:find (pull ?b [*])
        :where [?b :block/refs ?p] [?p :block/name "x"]]}`)
    ).toEqual(['sechs [[X]]', 'eins [[X]]', 'drei #X']);
  });

  it('knows Logseq’s rules', () => {
    expect(
      run(`{:query [:find (pull ?b [*])
        :where (task ?b #{"TODO"}) (page-ref ?b "x")]}`)
    ).toEqual(['eins [[X]]']);
    expect(
      run(`{:query [:find (pull ?b [*])
        :where (property ?b :owner "Leo")]}`)
    ).toEqual(['wichtig']);
    expect(
      run(`{:query [:find (pull ?p [*])
        :where (page-property ?p :type "projekt")]}`)
    ).toEqual(['Projekt/A']);
  });

  it('takes inputs, such as today and the current page', () => {
    expect(
      run(`{:query [:find (pull ?b [*])
        :in $ ?start ?end
        :where
        [?b :block/scheduled ?d]
        [(>= ?d ?start)]
        [(<= ?d ?end)]]
       :inputs [:today :+7d]}`)
    ).toEqual(['fünf']);
    expect(
      run(
        `{:query [:find (pull ?b [*])
        :in $ ?current
        :where [?b :block/page ?p] [?p :block/name ?current] [?b :block/marker "DONE"]]
       :inputs [:current-page]}`,
        'Projekt/A'
      )
    ).toEqual(['drei #X']);
    expect(
      run(`{:query [:find (pull ?p [*])
        :where [?p :block/journal-day ?d] [(> ?d 20261201)]]}`)
    ).toEqual(['2026-12-15']);
  });

  it('combines with not and or', () => {
    expect(
      run(`{:query [:find (pull ?b [*])
        :where [?b :block/marker "TODO"] (not [?b :block/priority "A"])]}`)
    ).toEqual(['fünf', 'eins [[X]]']);
    expect(
      run(`{:query [:find (pull ?b [*])
        :where (or [?b :block/marker "DONE"] [?b :block/marker "DOING"])]}`)
    ).toEqual(['zwei', 'drei #X']);
    expect(
      run(`{:query [:find (pull ?b [*])
        :where [?b :block/content ?c] [(clojure.string/includes? ?c "selbst")]]}`)
    ).toEqual(['Leo selbst']);
  });

  it('says what it cannot run instead of guessing', () => {
    expect(() =>
      run('{:query (task TODO) :result-transform (fn [r] (take 1 r))}')
    ).toThrow(':result-transform is not supported');
    expect(() =>
      run('{:query [:find (pull ?b [*]) :where [?b :block/created-at ?t]]}')
    ).toThrow(':block/created-at is not supported');
    expect(() =>
      run('{:query [:find (pull ?b [*]) :where (unknown-rule ?b)]}')
    ).toThrow('unknown-rule is not supported');
    expect(() => run('{:title "no query"}')).toThrow('has no :query');
    expect(() => run('{:query [:find (pull ?b [*]) :where')).toThrow();
  });
});
