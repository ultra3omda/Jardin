const ARABIC = /\p{Script=Arabic}/u;
const ARABIC_FIRST = /^\P{L}*\p{Script=Arabic}/u;

/** Letters that attach to the one before them, but not to the next. */
const JOINS_NO_NEXT_LETTER =
  /[\u0621-\u0625\u0627\u0629\u062F-\u0632\u0648\u0649\u0671-\u0673\u0675-\u0677\u0688-\u0699\u06C0-\u06CB\u06CD\u06CF\u06D2\u06D3\u06D5]/;

/** [alone, attached to the letter before] */
const LAM_ALEF: Record<string, [string, string]> = {
  '\u0622': ['\uFEF5', '\uFEF6'],
  '\u0623': ['\uFEF7', '\uFEF8'],
  '\u0625': ['\uFEF9', '\uFEFA'],
  '\u0627': ['\uFEFB', '\uFEFC'],
};

/** A letter or none, its vowel signs, then lam and alef with theirs. */
const LETTER_THEN_LAM_ALEF =
  /(\p{L}|\u0640)?(\p{Mn}*)\u0644(\p{Mn}*)([\u0622\u0623\u0625\u0627])/gu;

/** Shows the letter before it as attached to the next one. */
const JOINER = '\u200D';

export function hasArabic(text: string): boolean {
  return ARABIC.test(text);
}

/** Whether the first letter is Arabic: the text then reads from the right. */
export function startsInArabic(text: string): boolean {
  return ARABIC_FIRST.test(text);
}

/**
 * Writes lam followed by alef as the single character Unicode has for the pair.
 *
 * The two always share one glyph. Left to the font, @react-pdf loses that glyph
 * the second time it appears on a line, and doubles it next to a number.
 */
export function joinLamAlef(text: string): string {
  return text.replace(
    LETTER_THEN_LAM_ALEF,
    (_, before: string | undefined, vowels: string, lamVowels: string, alef: string) => {
      const [alone, attached] = LAM_ALEF[alef] ?? [alef, alef];
      const isAttached = before !== undefined && joinsNextLetter(before);
      const pair = isAttached ? `${JOINER}${attached}` : alone;
      return `${before ?? ''}${vowels}${pair}${lamVowels}`;
    },
  );
}

function joinsNextLetter(letter: string): boolean {
  return (hasArabic(letter) || letter === '\u0640') && !JOINS_NO_NEXT_LETTER.test(letter);
}
