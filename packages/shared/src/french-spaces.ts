/** A space that never ends a line. */
const HELD = '\u00a0';

const hold = (text: string): string =>
  // « :: » opens a number format, which reads plain spaces only.
  text.replace(/« /g, `«${HELD}`).replace(/ (?=[;?!»]|:(?!:))/g, HELD);

/**
 * French puts a space before « : ; ? ! » and inside its quotes. The texts are written with plain
 * ones; held to their word, they no longer leave a sign alone at the start of a line.
 */
export function holdFrenchSpaces<Texts>(texts: Texts): Texts;
export function holdFrenchSpaces(texts: unknown): unknown {
  if (typeof texts === 'string') return hold(texts);
  if (Array.isArray(texts)) return texts.map((text: unknown) => holdFrenchSpaces(text));
  if (typeof texts !== 'object' || texts === null) return texts;
  return Object.fromEntries(
    Object.entries(texts).map(([key, text]) => [key, holdFrenchSpaces(text)]),
  );
}
