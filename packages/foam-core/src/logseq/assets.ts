import { URI } from '../model/uri';
import { getDirectory, getExtension, relativeTo } from '../utils/path';

/** Logseq's name for a pasted file: `image_<time>_<n>.png` */
export function assetFileName(name: string, time: number, n = 0): string {
  const extension = getExtension(name).toLowerCase() || '.png';
  const base =
    name
      .slice(0, name.length - getExtension(name).length)
      .replace(/[^\p{L}\p{N}_-]+/gu, '_')
      .replace(/^_+|_+$/g, '') || 'image';
  return `${base}_${time}_${n}${extension}`;
}

export const assetUri = (root: URI, fileName: string) =>
  root.joinPath('assets', fileName);

/** The Markdown that shows `asset` on `page` */
export function assetLink(page: URI, asset: URI, label: string): string {
  const path = relativeTo(asset.path, getDirectory(page.path));
  return `![${label.replace(/[[\]]/g, '')}](${encodeURI(path)})`;
}
