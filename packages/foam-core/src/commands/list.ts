import { FoamTags } from '../model/tags';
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
