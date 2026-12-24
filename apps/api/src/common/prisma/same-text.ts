/**
 * The filter that finds a text whatever its capitals. PostgreSQL then compares a pattern, in
 * which "_" and "%" stand for any letter: "ben_ali@…" would also find "ben.ali@…".
 */
export function sameText(text: string): { equals: string; mode: 'insensitive' } {
  return { equals: text.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' };
}
