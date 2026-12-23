import fs from 'fs';
import path from 'path';

/*
 * Lovs' names stay inside lovs.*, and every command, view and setting is
 * scoped to a graph and actually used. See docs/designs/lovs-restructure.md
 * (G11) and scripts/foam-name-map.json.
 */

const PACKAGE = path.join(__dirname, '..');
const manifest = JSON.parse(
  fs.readFileSync(path.join(PACKAGE, 'package.json'), 'utf8')
);
const nameMap: { kind: string; old: string; new: string }[] = JSON.parse(
  fs.readFileSync(
    path.join(PACKAGE, '../../scripts/foam-name-map.json'),
    'utf8'
  )
);
const contributes = manifest.contributes;

/** The extension's own source files, without tests and test helpers */
function sourceFiles(dir = path.join(PACKAGE, 'src')): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === 'test' ? [] : sourceFiles(file);
    }
    return /\.ts$/.test(entry.name) &&
      !/\.(test|spec|ui|bench)\.ts$/.test(entry.name)
      ? [file]
      : [];
  });
}
const sources = sourceFiles().map(file => ({
  file: path.relative(PACKAGE, file),
  text: fs.readFileSync(file, 'utf8'),
}));

const commands: { command: string; title: string; category?: string }[] =
  contributes.commands;
const declared = new Set(commands.map(c => c.command));
const views: { id: string; when?: string }[] = Object.values(
  contributes.views
).flat() as any;
const menus: Record<string, { command: string; when?: string }[]> =
  contributes.menus;
const keybindings: { command: string; key: string; when?: string }[] =
  contributes.keybindings;
const settings = Object.keys(contributes.configuration.properties);
const whens = [
  ...views.map(v => v.when),
  ...Object.values(menus)
    .flat()
    .map(m => m.when),
  ...keybindings.map(k => k.when),
].filter((when): when is string => when !== undefined);

const outsideLovs = (names: string[]) =>
  names.filter(name => !name.startsWith('lovs'));

/** Shown in a Lovs graph only, or never shown */
const scoped = (when?: string) =>
  when === 'false' ||
  /\blovs\.active\b/.test(when ?? '') ||
  /\bview == lovs\./.test(when ?? '');

describe('Lovs names', () => {
  it('names every contribution and new name in lovs', () => {
    const contextKeys = whens.flatMap(
      when =>
        when.match(/(?<![\w.-])(foam-vscode|foam|logseq)[.:][\w.:-]+/g) ?? []
    );
    const activated = manifest.activationEvents
      .filter((event: string) => !event.startsWith('workspaceContains:'))
      .map((event: string) => event.slice(event.indexOf(':') + 1));
    expect({
      commands: outsideLovs([...declared]),
      settings: outsideLovs(settings),
      views: outsideLovs(views.map(v => v.id)),
      containers: outsideLovs(
        contributes.viewsContainers.activitybar.map(c => c.id)
      ),
      colours: outsideLovs(contributes.colors.map(c => c.id)),
      contextKeys,
      activationEvents: outsideLovs(activated),
      nameMap: outsideLovs(
        nameMap
          .filter(row => !['snippet', 'folder', 'package'].includes(row.kind))
          .map(row => row.new)
      ),
    }).toEqual({
      commands: [],
      settings: [],
      views: [],
      containers: [],
      colours: [],
      contextKeys: [],
      activationEvents: [],
      nameMap: [],
    });
  });

  it('gives every command the Lovs category, its own title and a palette entry', () => {
    const inPalette = new Set(menus.commandPalette.map(m => m.command));
    expect(commands.filter(c => c.category !== 'Lovs')).toEqual([]);
    expect(commands.filter(c => /^(Foam|Logseq):/.test(c.title))).toEqual([]);
    expect([...declared].filter(c => !inPalette.has(c))).toEqual([]);
  });

  it('shows views, menu entries and keybindings in a graph only', () => {
    expect(views.filter(v => !scoped(v.when))).toEqual([]);
    expect(
      Object.entries(menus).flatMap(([menu, entries]) =>
        entries.filter(m => !scoped(m.when)).map(m => ({ menu, ...m }))
      )
    ).toEqual([]);
    expect(keybindings.filter(k => !scoped(k.when))).toEqual([]);
  });

  it('reads settings from the lovs section in when clauses', () => {
    expect(whens.filter(when => /config\.(foam|logseq)\./.test(when))).toEqual(
      []
    );
  });

  it('names only declared commands in menus and keybindings', () => {
    const named = [
      ...Object.values(menus)
        .flat()
        .map(m => m.command),
      ...keybindings.map(k => k.command),
    ];
    expect(named.filter(command => !declared.has(command))).toEqual([]);
  });

  it('reads every declared setting somewhere', () => {
    // Keys read in a way this test cannot see, with where they are read
    const readElsewhere: string[] = [];
    const inWhen = (setting: string) =>
      whens.some(when =>
        new RegExp(`\\bconfig\\.${setting.replace(/\./g, '\\.')}\\b`).test(when)
      );
    const literals = sources.map(
      ({ text }) =>
        new Set(
          [...text.matchAll(/(['"])([^'"\n]*)\1/g)].map(match => match[2])
        )
    );
    const isRead = (setting: string) => {
      const parts = setting.split('.').slice(1);
      return literals.some(
        found =>
          found.has(setting) ||
          found.has(parts.join('.')) ||
          parts.some(
            (_, i) =>
              found.has(['lovs', ...parts.slice(0, i)].join('.')) &&
              found.has(parts.slice(i).join('.'))
          )
      );
    };
    expect(
      settings.filter(
        setting =>
          !readElsewhere.includes(setting) &&
          !inWhen(setting) &&
          !isRead(setting)
      )
    ).toEqual([]);
  });

  it('maps no two old names to one new name', () => {
    const news = nameMap
      .filter(row => row.kind !== 'snippet')
      .map(row => row.new);
    expect(news.filter((name, i) => news.indexOf(name) !== i)).toEqual([]);
  });

  it('calls the extension Lovs in the texts users read', () => {
    const readable = new Set([
      'title',
      'name',
      'label',
      'description',
      'markdownDescription',
      'enumDescriptions',
      'markdownEnumDescriptions',
      'deprecationMessage',
    ]);
    const texts = (value: unknown, key = ''): string[] =>
      typeof value === 'string'
        ? readable.has(key)
          ? [value]
          : []
        : value && typeof value === 'object'
          ? Object.entries(value).flatMap(([k, v]) =>
              texts(v, Array.isArray(value) ? key : k)
            )
          : [];
    expect({
      manifest: texts(contributes).filter(text =>
        /Loam Next|\bFoam\b/.test(text)
      ),
      source: sources.flatMap(({ file, text }) =>
        [...text.matchAll(/['"`][^'"`\n]*Loam Next[^'"`\n]*['"`]/g)].map(
          match => `${file}: ${match[0]}`
        )
      ),
    }).toEqual({ manifest: [], source: [] });
  });

  it('uses no Foam or Logseq names in string literals of the source', () => {
    const allowed = (file: string, literal: string) =>
      literal === 'foam.foam-vscode' &&
      file.endsWith(path.join('logseq', 'other-extensions.ts'));
    expect(
      sources.flatMap(({ file, text }) =>
        [
          ...text.matchAll(
            /['"`]((?:foam-vscode\.|foam\.|logseq\.|foam:)[^'"`\s]*)/g
          ),
        ]
          .map(match => match[1])
          .filter(literal => !allowed(file, literal))
          .map(literal => `${file}: ${literal}`)
      )
    ).toEqual([]);
  });
});
