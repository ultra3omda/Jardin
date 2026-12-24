import { properWords } from './names';

/** « Adam » and « Adem » are one letter apart out of four, « Adam » and « Lina » all four. */
const LETTERS_PER_SLIP = 3;

/**
 * Whether two names can be one person's, one of them misspelt: a word in common, and
 * the others a few letters apart. A brother or a sister has a first name of their own.
 */
export function isMisspelling(one: string, other: string): boolean {
  const words = properWords(one);
  const otherWords = properWords(other);
  const common = words.filter((word) => otherWords.includes(word));
  if (common.length === 0) return false;

  const rest = words.filter((word) => !common.includes(word)).join('');
  const otherRest = otherWords.filter((word) => !common.includes(word)).join('');
  if (rest === '' || otherRest === '') return common.length > 1;
  const slips = lettersApart(rest, otherRest);
  return slips * LETTERS_PER_SLIP <= Math.max(rest.length, otherRest.length);
}

/** How many letters to add, to remove or to replace to turn one word into the other. */
function lettersApart(one: string, other: string): number {
  const letters = [...other];
  const start = [0, ...letters.map((_, index) => index + 1)];
  const end = [...one].reduce(
    (above, letter) =>
      letters.reduce(
        (line, otherLetter, index) => [
          ...line,
          Math.min(
            (above[index] ?? 0) + (letter === otherLetter ? 0 : 1),
            (above[index + 1] ?? 0) + 1,
            (line[index] ?? 0) + 1,
          ),
        ],
        [(above[0] ?? 0) + 1],
      ),
    start,
  );
  return end[letters.length] ?? 0;
}
