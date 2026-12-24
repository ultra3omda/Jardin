/**
 * Marks, moods and appetites need some variety, not chance: the same words always
 * draw the same number, so that a demo written twice says the same thing.
 */

// FNV-1a, 32 bits: short, and spread enough for a class of fifteen.
const HASH_START = 0x811c9dc5;
const HASH_PRIME = 0x01000193;

/** A whole number between two bounds, both possible. */
export function draw(about: string, from: number, to: number): number {
  let hash = HASH_START;
  for (const char of about) hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), HASH_PRIME);
  // The low bits of this hash say little about its last letters.
  const mixed = Math.imul(hash ^ (hash >>> 15), HASH_PRIME) >>> 0;
  return from + (mixed % (to - from + 1));
}

/** One of the given choices. */
export function drawFrom<T>(about: string, choices: readonly T[]): T {
  return choices[draw(about, 0, choices.length - 1)];
}
