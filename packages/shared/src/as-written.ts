import type { Locale } from './index';

/**
 * A number, a code or a reference to put inside a sentence, with a direction of its own.
 * After an Arabic word, `2026-000123` would be shown as `000123-2026`.
 *
 * It adds characters that nobody sees: not for the name of a file, nor for what is sent.
 */
export function asWritten(text: string, locale: Locale): string {
  return locale === 'ar' ? `\u2068${text}\u2069` : text;
}
