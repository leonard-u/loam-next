/**
 * Logseq's file names: `A/B` is stored as `A___B.md`, and characters a file
 * name cannot hold are percent-encoded.
 */
const RESERVED = /[<>:"|?*\\#]/g;
/** Names Windows keeps for devices */
const WINDOWS_DEVICE = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

const encode = (c: string) =>
  '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0');

export function pageNameToFileName(page: string): string {
  let name = page
    .trim()
    // A `%` is only ambiguous when it would read as an encoded character
    .replace(/%(?=[0-9a-f]{2})/gi, '%25')
    .replace(RESERVED, encode)
    // An underscore run in the name must not read back as a namespace
    .replace(/___/g, '%5F%5F%5F')
    .replace(/\//g, '___');
  if (WINDOWS_DEVICE.test(name)) {
    name += '___';
  }
  // Windows drops a trailing dot
  return name.replace(/\.$/, '%2E');
}

export function fileNameToPageName(fileName: string): string {
  const name = fileName.replace(/___$/, '').replace(/___/g, '/');
  return name.replace(/(?:%[0-9a-f]{2})+/gi, m => {
    try {
      return decodeURIComponent(m);
    } catch {
      return m;
    }
  });
}

/** Page names are compared without case and surrounding space */
export const pageKey = (name: string) =>
  name.normalize('NFC').trim().toLowerCase();
