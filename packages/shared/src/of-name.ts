/** Decomposed, an accented letter begins with the plain one. */
const BEGINS_WITH_A_VOWEL = /^[aeiouœæ]/i;

/** "d'Amine", "de Nour": whose something is, in French. */
export function ofName(name: string): string {
  return BEGINS_WITH_A_VOWEL.test(name.normalize('NFD')) ? `d'${name}` : `de ${name}`;
}

/** Whose something is, for a text: French says `{ofName}`, the other languages `{name}`. */
export function whose(name: string): { name: string; ofName: string } {
  return { name, ofName: ofName(name) };
}
