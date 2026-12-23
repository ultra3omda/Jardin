interface PersonName {
  firstName: string;
  lastName: string;
}

/** Accents of Latin letters, then the hamza and vowel marks of Arabic, once decomposed (NFD). */
const COMBINING_MARKS = /[\u0300-\u036f\u064b-\u065f\u0670]/g;

/**
 * French order, blind to accents and case. The database cannot do it: its
 * image sorts by byte, which puts "Élyes" after "Zouari" and "ben ali" after both.
 */
const NAME_COLLATOR = new Intl.Collator('fr', { sensitivity: 'base' });

function fold(text: string): string {
  return text.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase();
}

/** True when every typed word is part of the name, whatever the order, the accents and the case. */
export function matchesName(fullName: string, typed: string): boolean {
  const name = fold(fullName);
  return fold(typed)
    .split(/\s+/)
    .every((word) => name.includes(word));
}

/** Sort callback: last name, then first name. */
export function compareByName(a: PersonName, b: PersonName): number {
  return (
    NAME_COLLATOR.compare(a.lastName, b.lastName) || NAME_COLLATOR.compare(a.firstName, b.firstName)
  );
}
