import { Alias, Resource, ResourceLink } from '../model/note';
import { Range } from '../model/range';
import { ParserPlugin } from '../services/markdown-parser';
import { LogseqGraph, TITLE_PROPERTY } from './graph';

export interface LogseqProperty {
  key: string;
  value: string;
  line: number;
  /** Column the value starts at */
  column: number;
}

const PROPERTY = /^(\s*(?:- )?)([\p{L}\p{N}_./-]+)::(?:\s+(.*?))?\s*$/u;

export function parsePropertyLine(
  text: string,
  line: number
): LogseqProperty | null {
  const m = PROPERTY.exec(text);
  if (!m) {
    return null;
  }
  const value = m[3] ?? '';
  return {
    key: m[2].toLowerCase(),
    value,
    line,
    column: value ? text.indexOf(value, m[1].length + m[2].length + 2) : 0,
  };
}

/**
 * The properties of the page itself: the `key:: value` lines the file starts
 * with, with or without a bullet in front of the first.
 */
export function parsePageProperties(text: string): LogseqProperty[] {
  const properties: LogseqProperty[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (properties.length === 0 && lines[i].trim() === '') {
      continue;
    }
    // A later bullet is a block of its own
    if (properties.length > 0 && /^\s*- /.test(lines[i])) {
      break;
    }
    const property = parsePropertyLine(lines[i], i);
    if (!property) {
      break;
    }
    properties.push(property);
  }
  return properties;
}

/** The comma-separated parts of a value, `[[a, b]]` being one part */
export function splitPropertyValue(
  property: LogseqProperty
): Array<{ text: string; range: Range }> {
  const parts: Array<{ text: string; range: Range }> = [];
  for (const m of property.value.matchAll(/\[\[.*?\]\]|[^,[]+|\[/g)) {
    const raw = m[0];
    const text = raw.replace(/^#?\[\[|\]\]$/g, '').trim();
    if (!text || text === '#' || text === '[') {
      continue;
    }
    const start = property.column + m.index! + raw.indexOf(raw.trim());
    parts.push({
      text: text.replace(/^#/, ''),
      range: Range.create(
        property.line,
        start,
        property.line,
        start + raw.trim().length
      ),
    });
  }
  return parts;
}

/**
 * Reads what Logseq adds to Markdown: page properties, and tags, which are
 * links to pages. `#[[long tag]]` needs nothing, as it holds a wikilink.
 */
export function createLogseqParserPlugin(graph: LogseqGraph): ParserPlugin {
  let source = '';
  let lines: string[] = [];
  return {
    name: 'logseq',
    onWillParseMarkdown: markdown => {
      source = markdown;
      lines = markdown.split(/\r?\n/);
      return markdown;
    },
    onDidVisitTree: (_tree, note) => {
      const aliases: Alias[] = [];
      for (const property of parsePageProperties(source)) {
        if (property.key === 'title' && property.value) {
          note.properties[TITLE_PROPERTY] = property.value;
        } else if (property.key === 'alias') {
          aliases.push(
            ...splitPropertyValue(property).map(p => ({
              title: p.text,
              range: p.range,
            }))
          );
        } else if (property.key === 'tags') {
          // Plain words in `tags::` are page names. `#tag` and `[[page]]`
          // there are found like anywhere else.
          for (const part of splitPropertyValue(property)) {
            const { line, character } = part.range.start;
            const raw = lines[line].slice(character, part.range.end.character);
            if (!raw.startsWith('#') && !raw.startsWith('[')) {
              note.tags.push({ label: part.text, range: part.range });
            }
          }
        }
        if (property.key !== 'title' && property.key !== 'alias') {
          note.properties[property.key] = property.value;
        }
      }
      note.aliases.push(...aliases);
      note.title = graph.pageName(note as Resource);
      const links: ResourceLink[] = note.tags.map(tag => {
        const { start, end } = tag.range;
        return {
          type: 'wikilink',
          rawText: lines[start.line].slice(start.character, end.character),
          range: tag.range,
          isEmbed: false,
          isTag: true,
        };
      });
      note.links.push(...links);
      // `tags:: [[long tag]]` is a link already, and a tag as well
      for (const property of parsePageProperties(source)) {
        if (property.key === 'tags') {
          for (const part of splitPropertyValue(property)) {
            const { line, character } = part.range.start;
            if (lines[line][character] === '[') {
              note.tags.push({ label: part.text, range: part.range });
            }
          }
        }
      }
    },
  };
}
