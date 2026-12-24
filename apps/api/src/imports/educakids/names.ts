/**
 * People's names as EducaKids writes them: transliterated, in one cell, the family
 * name first in the list of pupils and last in the payments.
 */

/** A family name does not stop after one of these: « Ben Testfam ». */
const PARTICLES: ReadonlySet<string> = new Set([
  ...['ben', 'bin', 'ibn', 'bent', 'bint', 'bel', 'el', 'al', 'bou', 'abou', 'abu'],
  ...['ould', 'oueld', 'ouled', 'haj', 'hadj', 'sidi', 'بن', 'ابن', 'بنت', 'ال', 'ابو'],
]);

/** First names that rarely come alone: « Mohamed Amine », « Fatma Zahra ». */
const COMPOUND_STARTERS: ReadonlySet<string> = new Set([
  ...['mohamed', 'mohammed', 'mouhamed', 'muhammad', 'med', 'ahmed', 'abd', 'abdel', 'abdul'],
  ...['fatma', 'fatima', 'nour', 'محمد', 'احمد', 'عبد', 'فاطمه', 'فاطمة', 'نور'],
]);

export interface SplitName {
  firstName: string;
  lastName: string;
  /** Nothing in the export proves where the first name starts: somebody has to look. */
  isGuess: boolean;
}

/** The words of a text without case, accents, vowel marks or punctuation. */
export function foldWords(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** The same key for the same name, in whichever order it was typed. */
export function nameKey(name: string): string {
  return foldWords(name).sort().join(' ');
}

/**
 * Splits a name of the list of pupils. The payments write the same name turned
 * round, first name first: where one becomes the other is where the first name
 * starts. Without such a proof it is a guess, unless only one place is possible.
 */
export function splitRosterName(name: string, inPayments: readonly string[] = []): SplitName {
  const words = wordsOf(name);
  if (words.length < 2) return { firstName: words[0] ?? '', lastName: '', isGuess: true };

  const earliest = Math.min(leadingParticles(words) + 1, words.length - 1);
  const proven = turningPoint(words, inPayments);
  const start = proven ?? Math.max(earliest, likelyStart(words));
  return {
    firstName: words.slice(start).join(' '),
    lastName: words.slice(0, start).join(' '),
    isGuess: proven === null && earliest < words.length - 1,
  };
}

/** Two spellings of one family name: a particle more or less, or a second name left out. */
export function areSameFamily(one: string, other: string): boolean {
  const [short = [], long = []] = [one, other]
    .map(withoutParticles)
    .sort((a, b) => a.length - b.length);
  if (short.length === 0) return false;
  return (
    foldWords(one).join('') === foldWords(other).join('') ||
    short.every((word, index) => word === long[index])
  );
}

/** The words that tell a person from another: « Ben » and « El » are everybody's. */
export function properWords(name: string): string[] {
  return foldWords(name).filter((word) => !PARTICLES.has(word));
}

export function haveCommonWord(one: string, other: string): boolean {
  const words = properWords(other);
  return properWords(one).some((word) => words.includes(word));
}

function wordsOf(name: string): string[] {
  return name.trim().split(/\s+/).filter(Boolean);
}

function fold(word: string): string {
  return foldWords(word).join('');
}

function leadingParticles(words: readonly string[]): number {
  const first = words.findIndex((word) => !PARTICLES.has(fold(word)));
  return first === -1 ? words.length : first;
}

function withoutParticles(name: string): string[] {
  const words = foldWords(name);
  return words.slice(leadingParticles(words));
}

function likelyStart(words: readonly string[]): number {
  const last = words.length - 1;
  return COMPOUND_STARTERS.has(fold(words[last - 1] ?? '')) ? last - 1 : last;
}

/** How many words the payments moved from the front to the back, when they agree on it. */
function turningPoint(words: readonly string[], inPayments: readonly string[]): number | null {
  const folded = words.map(fold);
  const spellings = inPayments.map((spelling) => wordsOf(spelling).map(fold).join(' '));
  const points = folded.flatMap((_, count) => {
    const turned = [...folded.slice(count), ...folded.slice(0, count)].join(' ');
    return count > 0 && spellings.includes(turned) ? [count] : [];
  });
  return points.length === 1 ? (points[0] ?? null) : null;
}
