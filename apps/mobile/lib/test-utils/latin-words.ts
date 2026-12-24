import type { Screen } from './render';

/** Same in every language. */
const KEPT = new Set(['PDF', 'CSV', 'Excel', 'Klasso', 'app', 'klasso', 'tn']);

/** Written in Latin letters whatever the language. */
const EMAIL_ADDRESS = /\S+@\S+/g;

/** What a screen reader says of an element, and what waits in an empty field. */
const SPOKEN = ['accessibilityLabel', 'aria-label', 'accessibilityHint', 'placeholder'] as const;

/**
 * The words in Latin letters that a screen shows or has read aloud. With the app in Arabic
 * and an API that answers in Arabic, there is none left once a screen is translated.
 */
export function latinWordsOn(screen: Screen): string[] {
  const spoken = screen.root
    .findAll(({ type }) => typeof type === 'string')
    .flatMap(({ props }) => SPOKEN.map((name) => props[name] as unknown))
    .filter((text): text is string => typeof text === 'string');
  const words = [...screen.texts(), ...spoken].flatMap(
    (text) => text.replace(EMAIL_ADDRESS, '').match(/\p{Script=Latin}{2,}/gu) ?? [],
  );
  return [...new Set(words)].filter((word) => !KEPT.has(word));
}
