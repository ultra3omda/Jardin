const STARTS_WITH_VOWEL = /^[aeiou]/i;
const ACCENTS = /\p{Diacritic}/gu;

/** `de Salma Gharbi`, `d’Amine Gharbi`: whose something is, in French. */
export function ofPerson(name: string): string {
  const isVowel = STARTS_WITH_VOWEL.test(name.normalize('NFD').replace(ACCENTS, ''));
  return isVowel ? `d’${name}` : `de ${name}`;
}
