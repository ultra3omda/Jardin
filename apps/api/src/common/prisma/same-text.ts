/**
 * The filter that finds a text whatever its capitals. PostgreSQL then compares a pattern, in
 * which "_" and "%" stand for any letter: "ben_ali@…" would also find "ben.ali@…".
 */
export function sameText(text: string): { equals: string; mode: 'insensitive' } {
  return { equals: asPattern(text), mode: 'insensitive' };
}

/** The filter that finds a text inside another. It does not see through accents: `matchesSearch` does. */
export function withText(text: string): { contains: string; mode: 'insensitive' } {
  return { contains: asPattern(text), mode: 'insensitive' };
}

const asPattern = (text: string): string => text.replace(/[\\%_]/g, '\\$&');
