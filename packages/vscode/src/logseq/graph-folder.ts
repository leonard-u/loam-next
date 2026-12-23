/** A folder holds `logseq/config.edn`, but it cannot be read */
export class UnreadableGraphConfig<F> extends Error {
  constructor(readonly folder: F, readonly cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause));
  }
}

/**
 * The first folder that is a Logseq graph, with its `config.edn`.
 * `readConfig` gives `undefined` for a folder without one and throws for one
 * it cannot read, which stops the search with `UnreadableGraphConfig`.
 */
export async function findGraphFolder<F>(
  folders: readonly F[],
  readConfig: (folder: F) => Promise<string | undefined>
): Promise<{ folder: F; config: string } | undefined> {
  for (const folder of folders) {
    let config: string | undefined;
    try {
      config = await readConfig(folder);
    } catch (cause) {
      throw new UnreadableGraphConfig(folder, cause);
    }
    if (config !== undefined) {
      return { folder, config };
    }
  }
  return undefined;
}
