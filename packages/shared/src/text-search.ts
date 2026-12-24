/** Accents of Latin letters, then the hamza and vowel marks of Arabic, once decomposed (NFD). */
const COMBINING_MARKS = /[\u0300-\u036f\u064b-\u065f\u0670]/g;

function fold(text: string): string {
  return text.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase();
}

/** True when the text contains every typed word, whatever the order, the accents and the case. */
export function matchesSearch(text: string, typed: string): boolean {
  const searched = fold(text);
  return fold(typed)
    .split(/\s+/)
    .every((word) => searched.includes(word));
}
