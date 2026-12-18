import { foldForMatching } from '../utils/string';

const isWordStart = (text: string, i: number) =>
  i === 0 || /[\s/_\-.,:([]/.test(text[i - 1]);

/**
 * How well `query` matches `text`, higher being better; `null` when it does
 * not. Whole and leading matches rank first, then words that start with what
 * was typed, then the letters in order (`prj alp` finds `Projekt/Alpha`).
 */
export function fuzzyScore(query: string, text: string): number | null {
  const q = foldForMatching(query).trim().replace(/\s+/g, ' ');
  const t = foldForMatching(text);
  if (!q) {
    return 0;
  }
  if (t === q) {
    return 10000;
  }
  if (t.startsWith(q)) {
    return 9000 - t.length;
  }
  // The last part of a namespace is a page's own name
  const last = t.slice(t.lastIndexOf('/') + 1);
  if (last.startsWith(q)) {
    return 8500 - t.length;
  }
  const at = t.indexOf(q);
  if (at >= 0) {
    return (isWordStart(t, at) ? 8000 : 7000) - at - t.length;
  }
  // Each word typed must be found, at the start of a word if it can
  const words = q.split(' ');
  if (words.length > 1) {
    let total = 0;
    for (const word of words) {
      const score = fuzzyScore(word, text);
      if (score === null) {
        return null;
      }
      total += score;
    }
    return Math.min(6900, total / words.length - 1000);
  }
  // Letters in order, preferring runs and starts of words
  let score = 0;
  let from = 0;
  let previous = -2;
  for (const c of q) {
    let i = t.indexOf(c, from);
    // Jump to the start of a word when one comes later
    for (let j = i; j >= 0 && j < t.length; j = t.indexOf(c, j + 1)) {
      if (isWordStart(t, j) && j !== previous + 1) {
        if (i !== previous + 1) {
          i = j;
        }
        break;
      }
    }
    if (i < 0) {
      return null;
    }
    score += i === previous + 1 ? 30 : isWordStart(t, i) ? 20 : 1;
    score -= Math.min(5, i - from);
    previous = i;
    from = i + 1;
  }
  return score * 10 - t.length;
}
