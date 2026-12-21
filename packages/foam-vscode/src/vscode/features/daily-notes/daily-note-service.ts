import { fileExists } from '../../services/editor';
import { requireLogseqGraph } from '../../../logseq/active-graph';
import { openOrCreatePage } from '../../../logseq/journal';

/** The link to the journal of each date, e.g. `[[Dec 17th, 2026]]` */
export async function getDailyNoteLinks(dates: Date[]): Promise<string[]> {
  const graph = requireLogseqGraph();
  return dates.map(date => `[[${graph.journalTitle(date)}]]`);
}

/**
 * Opens the daily note for the given date, creating it if it does not exist.
 */
export async function openDailyNoteFor(date?: Date) {
  if (date == null) {
    return;
  }
  await createDailyNoteIfNotExists(date);
}

/** Opens the journal for `targetDate`, creating it if it does not exist. */
export async function createDailyNoteIfNotExists(targetDate: Date) {
  const uri = requireLogseqGraph().journalUri(targetDate);
  const didCreateFile = !(await fileExists(uri));
  await openOrCreatePage(uri);
  return { didCreateFile, uri };
}
