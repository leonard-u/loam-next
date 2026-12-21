import { FoamGraph } from '../model/graph';
import { FoamTags } from '../model/tags';
import { FoamWorkspace } from '../model/workspace';
import { Resource } from '../model/note';
import { URI } from '../model/uri';

// ─── Return types ─────────────────────────────────────────────────────────────

export interface NoteItem {
  id: string;
  uri: URI;
  title: string;
  type: string;
  tags: string[];
}

export interface TagItem {
  tag: string;
  count: number;
}

// ─── Domain functions ─────────────────────────────────────────────────────────

export function listTags(
  foamTags: FoamTags,
  opts: { prefix?: string; sort?: 'count' | 'name'; limit?: number }
): TagItem[] {
  let entries = Array.from(foamTags.tags.entries()).map(([tag, locations]) => ({
    tag,
    count: locations.length,
  }));

  if (opts.prefix) {
    entries = entries.filter(e => e.tag.startsWith(opts.prefix!));
  }

  entries.sort((a, b) =>
    opts.sort === 'count' ? b.count - a.count : a.tag.localeCompare(b.tag)
  );

  if (opts.limit !== undefined) {
    entries = entries.slice(0, opts.limit);
  }

  return entries;
}

export interface OrphansOptions {
  /**
   * Types to exclude from the result. Defaults to `['attachment', 'image']`
   * — only `note`-typed resources are eligible to be orphans.
   */
  excludeTypes?: string[];
  /**
   * When true, outgoing links whose target type is one of `excludeTypes`
   * (e.g. attachments and images) don't count toward "has outgoing links".
   * A note that only links to images is treated as an orphan. Defaults to
   * `false`.
   */
  ignoreOutgoingExcludedTypes?: boolean;
}

const DEFAULT_EXCLUDE_TYPES = ['attachment', 'image'];

export function getOrphans(
  workspace: FoamWorkspace,
  graph: FoamGraph,
  opts: OrphansOptions = {}
): Resource[] {
  const excludeTypes = opts.excludeTypes ?? DEFAULT_EXCLUDE_TYPES;
  const ignoreOutgoingExcluded = opts.ignoreOutgoingExcludedTypes ?? false;

  return workspace.list().filter(r => {
    if (excludeTypes.includes(r.type)) return false;
    const outgoing = ignoreOutgoingExcluded
      ? graph
          .getLinks(r.uri)
          .filter(c => !excludeTypes.includes(workspace.find(c.target)?.type))
      : graph.getLinks(r.uri);
    const incoming = graph.getBacklinks(r.uri);
    return outgoing.length === 0 && incoming.length === 0;
  });
}
