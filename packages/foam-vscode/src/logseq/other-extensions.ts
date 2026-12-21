/** Extensions that also answer for Markdown links, with the names users know */
const OTHERS = [
  { id: 'foam.foam-vscode', name: 'Foam' },
  { id: 'ciceroisback.loam', name: 'Loam' },
];

/**
 * The notice to show when Foam or Loam is enabled next to Lovs, whose
 * completion, hovers and link warnings would then appear twice.
 */
export function otherExtensionNotice(
  isEnabled: (id: string) => boolean,
  dismissed: boolean
): { message: string; ids: string[] } | undefined {
  const found = OTHERS.filter(other => isEnabled(other.id));
  if (dismissed || found.length === 0) {
    return undefined;
  }
  const one = found.length === 1;
  const names = found.map(other => other.name).join(' and ');
  return {
    message: `${names} ${
      one ? 'is' : 'are'
    } enabled in this workspace, so completion, hovers and link warnings appear twice. Disable ${
      one ? 'it' : 'them'
    } for this workspace in the Extensions view.`,
    ids: found.map(other => other.id),
  };
}
